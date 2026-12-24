const PIN_HASH_KEY = 'fincenter_v4_pin_hash';
const PIN_SALT_KEY = 'fincenter_v4_pin_salt';
const PIN_ENABLED_KEY = 'fincenter_v4_pin_enabled';

async function sha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isPinEnabled(): boolean {
  try {
    return (
      localStorage.getItem(PIN_ENABLED_KEY) === 'true' &&
      Boolean(localStorage.getItem(PIN_HASH_KEY))
    );
  } catch {
    return false;
  }
}

export async function setPin(pin: string): Promise<void> {
  if (!/^\d{4,6}$/.test(pin)) {
    throw new Error('PIN must be 4 to 6 digits.');
  }
  const salt = randomSalt();
  const hash = await sha256Hex(`${salt}:${pin}`);
  localStorage.setItem(PIN_SALT_KEY, salt);
  localStorage.setItem(PIN_HASH_KEY, hash);
  localStorage.setItem(PIN_ENABLED_KEY, 'true');
}

export async function verifyPin(pin: string): Promise<boolean> {
  const salt = localStorage.getItem(PIN_SALT_KEY);
  const expected = localStorage.getItem(PIN_HASH_KEY);
  if (!salt || !expected) return true;
  const actual = await sha256Hex(`${salt}:${pin}`);
  return actual === expected;
}

export function disablePin(): void {
  localStorage.removeItem(PIN_HASH_KEY);
  localStorage.removeItem(PIN_SALT_KEY);
  localStorage.setItem(PIN_ENABLED_KEY, 'false');
}
