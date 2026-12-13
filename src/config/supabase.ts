import 'react-native-url-polyfill/auto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Cloud sync is opt-in: until EXPO_PUBLIC_SUPABASE_URL and
 * EXPO_PUBLIC_SUPABASE_ANON_KEY are set (see .env.example /
 * SUPABASE_SETUP.md), the app runs fully local-only with AsyncStorage.
 *
 * The anon key is a public client key (safe to ship in the app);
 * all access control is done with row-level policies + the secret
 * Trip Code. Never put the service_role key in the app.
 */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl as string, supabaseAnonKey as string, {
      auth: {
        // No-login design: Trip Code is the credential, Supabase Auth unused.
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  : null;
