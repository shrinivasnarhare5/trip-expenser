// Pure helpers for generating and normalising shareable Trip Codes.
// Kept dependency-free so they can be unit-tested with plain Node.

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I confusion
const CODE_SUFFIX_LENGTH = 6;

export function generateTripCode(tripName: string): string {
  const letters = tripName.replace(/[^a-zA-Z]/g, '').toUpperCase();
  const prefix = (letters.slice(0, 4) || 'TRIP').padEnd(2, 'X');

  let suffix = '';
  for (let i = 0; i < CODE_SUFFIX_LENGTH; i++) {
    suffix += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return `${prefix}-${suffix}`;
}

/** Normalises user-typed codes: trims, uppercases, drops inner spaces. */
export function normalizeTripCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}
