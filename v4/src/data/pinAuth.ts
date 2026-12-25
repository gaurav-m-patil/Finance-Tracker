const PIN_HASH_KEY = 'fincenter_v4_pin_hash';
const PIN_SALT_KEY = 'fincenter_v4_pin_salt';
const PIN_ENABLED_KEY = 'fincenter_v4_pin_enabled';
const PIN_LENGTH_KEY = 'fincenter_v4_pin_length';
const PIN_FAILS_KEY = 'fincenter_v4_pin_fails';
const PIN_LOCK_UNTIL_KEY = 'fincenter_v4_pin_lock_until';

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

export function getPinLockRemainingSec(): number {
  try {
    const until = parseInt(localStorage.getItem(PIN_LOCK_UNTIL_KEY) ?? '0', 10);
    if (!until || Number.isNaN(until)) return 0;
    const rem = Math.ceil((until - Date.now()) / 1000);
    return rem > 0 ? rem : 0;
  } catch {
    return 0;
  }
}

export function computeCooldownSeconds(failCount: number): number {
  if (failCount < 5) return 0;
  const tier = failCount - 5;
  return Math.min(300, 15 * Math.pow(2, tier));
}

export function getPinLength(): number | null {
  try {
    const raw = parseInt(localStorage.getItem(PIN_LENGTH_KEY) ?? '', 10);
    return raw >= 4 && raw <= 6 ? raw : null;
  } catch {
    return null;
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
  localStorage.setItem(PIN_LENGTH_KEY, String(pin.length));
  localStorage.setItem(PIN_ENABLED_KEY, 'true');
  localStorage.removeItem(PIN_FAILS_KEY);
  localStorage.removeItem(PIN_LOCK_UNTIL_KEY);
}

export async function verifyPin(
  pin: string,
  options: { countFailure?: boolean } = { countFailure: true }
): Promise<boolean> {
  if (getPinLockRemainingSec() > 0) return false;
  const salt = localStorage.getItem(PIN_SALT_KEY);
  const expected = localStorage.getItem(PIN_HASH_KEY);
  if (!salt || !expected) return true;
  const actual = await sha256Hex(`${salt}:${pin}`);
  if (actual === expected) {
    localStorage.removeItem(PIN_FAILS_KEY);
    localStorage.removeItem(PIN_LOCK_UNTIL_KEY);
    return true;
  }
  if (options.countFailure !== false) {
    try {
      const fails = parseInt(localStorage.getItem(PIN_FAILS_KEY) ?? '0', 10) + 1;
      localStorage.setItem(PIN_FAILS_KEY, String(fails));
      const cd = computeCooldownSeconds(fails);
      if (cd > 0) {
        localStorage.setItem(PIN_LOCK_UNTIL_KEY, String(Date.now() + cd * 1000));
      }
    } catch {
      // ignore storage errors
    }
  }
  return false;
}

export function disablePin(): void {
  localStorage.removeItem(PIN_HASH_KEY);
  localStorage.removeItem(PIN_SALT_KEY);
  localStorage.removeItem(PIN_LENGTH_KEY);
  localStorage.removeItem(PIN_FAILS_KEY);
  localStorage.removeItem(PIN_LOCK_UNTIL_KEY);
  localStorage.setItem(PIN_ENABLED_KEY, 'false');
}
