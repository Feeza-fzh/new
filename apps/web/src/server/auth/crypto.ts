/**
 * Cryptographic primitives for auth (N-13, A2, PRD 7.3).
 * Uses Node.js built-in argon2id, SHA-256, randomBytes, randomInt, timingSafeEqual.
 */
import { argon2, createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const argon2Async = promisify(argon2);

const ARGON2_MEMORY_KIB = 65536;
const ARGON2_PASSES = 3;
const ARGON2_PARALLELISM = 1;
const ARGON2_TAG_LENGTH = 32;

// Valid PHC argon2id hash with identical parameters used when an email does not exist,
// keeping unknown-email vs wrong-password login timing uniform.
export const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=3,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

// 8-character device userCode alphabet omitting look-alikes (0/O, 1/I/L) per PRD 7.3.
const USER_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const USER_CODE_LENGTH = 8;

export function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw, 'utf8').digest('hex');
}

export function generateOpaqueToken(byteLength = 32): string {
  return randomBytes(byteLength).toString('base64url');
}

export function generateUserCode(): string {
  let code = '';
  for (let i = 0; i < USER_CODE_LENGTH; i += 1) {
    code += USER_CODE_ALPHABET[randomInt(USER_CODE_ALPHABET.length)] ?? 'A';
  }
  return code;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const hashA = createHash('sha256').update(a, 'utf8').digest();
  const hashB = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(hashA, hashB) && a.length === b.length;
}

/**
 * Hash a password using argon2id (N-13) formatted as a standard PHC string.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await argon2Async('argon2id', {
    message: password,
    nonce: salt,
    memory: ARGON2_MEMORY_KIB,
    passes: ARGON2_PASSES,
    parallelism: ARGON2_PARALLELISM,
    tagLength: ARGON2_TAG_LENGTH,
  });

  const saltB64 = salt.toString('base64').replace(/=+$/, '');
  const hashB64 = derived.toString('base64').replace(/=+$/, '');
  return `$argon2id$v=19$m=${ARGON2_MEMORY_KIB},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}$${saltB64}$${hashB64}`;
}

/**
 * Verify a candidate password against a stored PHC argon2id hash in constant time.
 */
export async function verifyPassword(storedHash: string, password: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[1] !== 'argon2id' || parts[2] !== 'v=19') {
    return false;
  }
  const paramMap = new Map<string, number>();
  for (const segment of (parts[3] ?? '').split(',')) {
    const [k, v] = segment.split('=');
    const num = Number(v);
    if (k && Number.isInteger(num) && num > 0) {
      paramMap.set(k, num);
    }
  }
  const memory = paramMap.get('m');
  const passes = paramMap.get('t');
  const parallelism = paramMap.get('p');
  const saltB64 = parts[4];
  const hashB64 = parts[5];
  if (!memory || !passes || !parallelism || !saltB64 || !hashB64) {
    return false;
  }

  const salt = Buffer.from(saltB64, 'base64');
  const expected = Buffer.from(hashB64, 'base64');
  if (salt.length === 0 || expected.length === 0) {
    return false;
  }

  const derived = await argon2Async('argon2id', {
    message: password,
    nonce: salt,
    memory,
    passes,
    parallelism,
    tagLength: expected.length,
  });
  return timingSafeEqual(derived, expected);
}
