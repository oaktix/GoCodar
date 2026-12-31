import crypto from 'crypto';

/**
 * AES-256-GCM for server-side secrets (queued GitHub tokens). The key comes from ENCRYPTION_KEY,
 * a passphrase of at least 32 characters, stretched with scrypt. There is no development fallback:
 * a missing or weak key stops the process from encrypting anything.
 */

const ALGORITHM = 'aes-256-gcm';
let cachedKey: Buffer | null = null;

function key(): Buffer {
  if (cachedKey) return cachedKey;
  const passphrase = process.env.ENCRYPTION_KEY || '';
  if (passphrase.length < 32) {
    throw new Error('ENCRYPTION_KEY is missing or shorter than 32 characters. Generate one with: openssl rand -hex 32');
  }
  cachedKey = crypto.scryptSync(passphrase, 'gocodar-secrets-v1', 32);
  return cachedKey;
}

export function encrypt(text: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key(), iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decrypt(ciphertext: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 3) throw new Error('Invalid ciphertext format');
  const [ivHex, authTagHex, encryptedHex] = parts;
  const decipher = crypto.createDecipheriv(ALGORITHM, key(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(encryptedHex, 'hex')), decipher.final()]).toString('utf8');
}
