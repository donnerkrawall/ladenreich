import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/** Passwörter werden nie im Klartext gespeichert: scrypt mit zufälligem Salt je Konto. */

const KEY_LENGTH = 64;
const SALT_BYTES = 16;

export const PASSWORD_MIN = 4;
export const PASSWORD_MAX = 100;

export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_BYTES).toString('hex');
  const hash = scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const expected = Buffer.from(parts[2], 'hex');
  if (expected.length !== KEY_LENGTH) return false;
  const actual = scryptSync(password, parts[1], KEY_LENGTH);
  return timingSafeEqual(actual, expected);
}

/** Prüft ein neues Passwort und gibt eine deutsche Fehlermeldung oder null zurück. */
export function passwordProblem(password: unknown): string | null {
  if (typeof password !== 'string' || password.length === 0) return 'Bitte ein Passwort eingeben.';
  if (password.length < PASSWORD_MIN) return `Das Passwort muss mindestens ${PASSWORD_MIN} Zeichen haben.`;
  if (password.length > PASSWORD_MAX) return `Das Passwort darf höchstens ${PASSWORD_MAX} Zeichen haben.`;
  return null;
}

/** Vergleicht zwei Geheimnisse in konstanter Zeit, unabhängig von der Länge. */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a, 'utf8').digest();
  const hb = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(ha, hb);
}

// Fester Dummy-Hash: gleiche Rechenzeit bei unbekanntem Namen, damit keine Rückschlüsse möglich sind.
const DUMMY_HASH = hashPassword('ladenreich-dummy-passwort');

export function verifyAgainstDummy(password: string): void {
  verifyPassword(password, DUMMY_HASH);
}
