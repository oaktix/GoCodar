import { encrypt, decrypt } from './encryption';

/**
 * Vault Service for managing BYOK API Keys & Sensitive Connections.
 * PRD § 7: Zero-leak guarantees. Credentials must never be returned unencrypted to client responses,
 * written to logs, or exposed to AI prompts.
 */

export interface VaultCredentialInput {
  connectionId: string;
  provider: 'openrouter' | 'openai' | 'anthropic' | 'gemini' | 'vercel' | 'netlify' | 'supabase_service';
  label: string;
  apiKey: string;
}

export interface StoredVaultRecord {
  connectionId: string;
  provider: string;
  label: string;
  encryptedKey: string;
  maskedKey: string;
  createdAt: string;
  updatedAt: string;
}

// In-memory vault cache (mimics DB store)
const vaultCache: Map<string, StoredVaultRecord> = new Map();

function maskApiKey(key: string): string {
  if (key.length <= 8) return '****';
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

/**
 * Encrypts and stores credentials safely.
 */
export function storeVaultCredential(input: VaultCredentialInput): StoredVaultRecord {
  const encryptedKey = encrypt(input.apiKey);
  const maskedKey = maskApiKey(input.apiKey);
  const now = new Date().toISOString();

  const record: StoredVaultRecord = {
    connectionId: input.connectionId,
    provider: input.provider,
    label: input.label,
    encryptedKey,
    maskedKey,
    createdAt: vaultCache.get(input.connectionId)?.createdAt || now,
    updatedAt: now,
  };

  vaultCache.set(input.connectionId, record);
  return record;
}

/**
 * Retrieves the raw decrypted key for server-side provider adapters ONLY.
 * Never send this result to the frontend.
 */
export function getDecryptedVaultKey(connectionId: string): string {
  const record = vaultCache.get(connectionId);
  if (!record) {
    throw new Error(`Vault credential not found: ${connectionId}`);
  }
  return decrypt(record.encryptedKey);
}

/**
 * Returns safe metadata for UI display (masked keys only).
 */
export function listVaultCredentialsSafe(): Array<Omit<StoredVaultRecord, 'encryptedKey'>> {
  return Array.from(vaultCache.values()).map(({ encryptedKey, ...safe }) => safe);
}

/**
 * Deletes a vault credential by connectionId.
 */
export function deleteVaultCredential(connectionId: string): boolean {
  return vaultCache.delete(connectionId);
}
