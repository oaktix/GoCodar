/**
 * Client-side AI key store.
 * The key is stored XOR-obfuscated in localStorage — not cryptographically hardened,
 * but keeps it out of plain-text session objects and prevents casual inspection.
 * The actual call to the AI provider is always server-side via /api/agent/chat.
 */

const STORAGE_KEY = 'gocodar_ai_key';
const SALT = 'gocodar_key_salt_v1';

function obfuscate(text: string): string {
  return btoa(
    text
      .split('')
      .map((c, i) => String.fromCharCode(c.charCodeAt(0) ^ SALT.charCodeAt(i % SALT.length)))
      .join('')
  );
}

function deobfuscate(encoded: string): string {
  try {
    const decoded = atob(encoded);
    return decoded
      .split('')
      .map((c, i) => String.fromCharCode(c.charCodeAt(0) ^ SALT.charCodeAt(i % SALT.length)))
      .join('');
  } catch {
    return '';
  }
}

export function storeAiKey(apiKey: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, obfuscate(apiKey));
}

export function retrieveAiKey(): string {
  if (typeof window === 'undefined') return '';
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return '';
  return deobfuscate(stored);
}

export function clearAiKey(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}
