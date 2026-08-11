/**
 * Secret scanner — detects API keys, tokens, passwords, and high-entropy
 * strings in arbitrary text before any memory write, commit, or push.
 *
 * PRD § 22 — Memory Privacy
 * PRD § 7  — AI Connection Security
 */

export interface ScanMatch {
  rule: string;
  description: string;
  match: string; // redacted excerpt
  line?: number;
}

export interface ScanResult {
  clean: boolean;
  matches: ScanMatch[];
  totalLines: number;
}

// ─── Regex Rules ─────────────────────────────────────────────────────────────

interface SecretRule {
  id: string;
  description: string;
  pattern: RegExp;
}

const RULES: SecretRule[] = [
  {
    id: 'openai_key',
    description: 'OpenAI API key',
    pattern: /sk-[A-Za-z0-9]{20,}/,
  },
  {
    id: 'anthropic_key',
    description: 'Anthropic API key',
    pattern: /sk-ant-[A-Za-z0-9\-]{20,}/,
  },
  {
    id: 'openrouter_key',
    description: 'OpenRouter API key',
    pattern: /sk-or-[A-Za-z0-9\-]{20,}/,
  },
  {
    id: 'google_api_key',
    description: 'Google / Gemini API key',
    pattern: /AIza[0-9A-Za-z\-_]{35}/,
  },
  {
    id: 'github_pat',
    description: 'GitHub personal access token',
    pattern: /ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9]{22,}/,
  },
  {
    id: 'github_oauth',
    description: 'GitHub OAuth token',
    pattern: /gho_[A-Za-z0-9]{36}/,
  },
  {
    id: 'stripe_key',
    description: 'Stripe secret key',
    pattern: /sk_live_[0-9a-zA-Z]{24,}/,
  },
  {
    id: 'stripe_restricted_key',
    description: 'Stripe restricted key',
    pattern: /rk_live_[0-9a-zA-Z]{24,}/,
  },
  {
    id: 'aws_access_key',
    description: 'AWS access key ID',
    pattern: /AKIA[0-9A-Z]{16}/,
  },
  {
    id: 'aws_secret_key',
    description: 'AWS secret access key',
    pattern: /(?:aws_secret_access_key|AWS_SECRET_ACCESS_KEY)\s*[=:]\s*["']?[A-Za-z0-9/+=]{40}["']?/i,
  },
  {
    id: 'private_key',
    description: 'Private key block',
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  },
  {
    id: 'supabase_service_role',
    description: 'Supabase service role key (JWT-shaped, long)',
    pattern: /eyJ[A-Za-z0-9_\-]{100,}/,
  },
  {
    id: 'generic_bearer',
    description: 'Generic long bearer token in header assignment',
    pattern: /Authorization:\s*Bearer\s+[A-Za-z0-9._\-]{40,}/i,
  },
  {
    id: 'generic_password_assignment',
    description: 'Password in key=value assignment',
    pattern: /(?:password|passwd|pwd)\s*[=:]\s*["']?[^\s"']{8,}["']?/i,
  },
  {
    id: 'dotenv_secret',
    description: 'Secret value in .env-style assignment',
    pattern: /(?:SECRET|API_KEY|ACCESS_TOKEN|AUTH_TOKEN)\s*=\s*["']?[A-Za-z0-9_.\/+\-]{16,}["']?/i,
  },
];

// ─── Shannon Entropy ─────────────────────────────────────────────────────────

function shannonEntropy(str: string): number {
  const freq: Record<string, number> = {};
  for (const ch of str) freq[ch] = (freq[ch] ?? 0) + 1;
  const len = str.length;
  let h = 0;
  for (const count of Object.values(freq)) {
    const p = count / len;
    h -= p * Math.log2(p);
  }
  return h;
}

/** Detect high-entropy base64 or hex blobs (≥32 chars, entropy ≥ 4.5 bits/char). */
function detectHighEntropyStrings(line: string): ScanMatch[] {
  const matches: ScanMatch[] = [];
  const candidates = line.match(/[A-Za-z0-9+/=_\-]{32,}/g) ?? [];
  for (const candidate of candidates) {
    if (shannonEntropy(candidate) >= 4.5) {
      matches.push({
        rule: 'high_entropy_string',
        description: 'High-entropy string that may be a secret',
        match: candidate.slice(0, 12) + '...[redacted]',
      });
    }
  }
  return matches;
}

// ─── Scanner ─────────────────────────────────────────────────────────────────

/**
 * Scan arbitrary text for secrets.
 *
 * @param text The content to scan (e.g. file content, agent output, memory update).
 * @param opts.skipEntropy Skip the high-entropy heuristic (useful for source-code imports).
 */
export function scanForSecrets(
  text: string,
  opts: { skipEntropy?: boolean } = {},
): ScanResult {
  const lines = text.split('\n');
  const found: ScanMatch[] = [];

  lines.forEach((line, idx) => {
    for (const rule of RULES) {
      if (rule.pattern.test(line)) {
        const rawMatch = (line.match(rule.pattern) ?? [''])[0];
        found.push({
          rule: rule.id,
          description: rule.description,
          match: rawMatch.slice(0, 12) + '...[redacted]',
          line: idx + 1,
        });
      }
    }

    if (!opts.skipEntropy) {
      const entropyMatches = detectHighEntropyStrings(line);
      for (const m of entropyMatches) {
        found.push({ ...m, line: idx + 1 });
      }
    }
  });

  return {
    clean: found.length === 0,
    matches: found,
    totalLines: lines.length,
  };
}

/** Convenience: throw if any secrets detected. Used as a gate before memory writes or commits. */
export function assertNoSecrets(text: string, context = 'content'): void {
  const result = scanForSecrets(text);
  if (!result.clean) {
    const descriptions = result.matches.map(m => `[${m.rule}] ${m.description} (line ${m.line})`).join('; ');
    throw new Error(
      `SECRET_DETECTED: Potential secrets found in ${context}. Blocked to protect credentials. Details: ${descriptions}`,
    );
  }
}
