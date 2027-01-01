/**
 * Secure PIN hashing using Web Crypto PBKDF2-SHA256 (100,000 iterations + 16-byte random salt).
 * Format: `pbkdf2_v1$<saltBase64>$<hashBase64>`
 *
 * Legacy plaintext 4-6 digit PINs are supported during verification so existing installs
 * can transparently upgrade to hashed PINs without locking the user out.
 */

const HASH_PREFIX = 'pbkdf2_v1$';
const ITERATIONS = 100_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function isHashedPin(value: string): boolean {
  return value.startsWith(HASH_PREFIX);
}

async function deriveKeyBytes(pin: string, salt: Uint8Array): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

export async function hashPin(pin: string): Promise<string> {
  const clean = pin.trim();
  if (!clean) return '';
  if (isHashedPin(clean)) return clean;

  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure Web Crypto API is unavailable in this environment.');
  }

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const derived = await deriveKeyBytes(clean, salt);
  return `${HASH_PREFIX}${bytesToBase64(salt)}$${bytesToBase64(derived)}`;
}

export async function verifyPin(input: string, stored: string): Promise<boolean> {
  const cleanInput = input.trim();
  const cleanStored = stored.trim();
  if (!cleanStored || !cleanInput) return false;

  // Legacy plaintext compatibility (for seamless migration from v0.2.19 local installs)
  if (!isHashedPin(cleanStored)) {
    return cleanInput === cleanStored;
  }

  const parts = cleanStored.slice(HASH_PREFIX.length).split('$');
  if (parts.length !== 2) return false;

  try {
    const salt = base64ToBytes(parts[0]);
    const expected = base64ToBytes(parts[1]);
    const actual = await deriveKeyBytes(cleanInput, salt);
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
