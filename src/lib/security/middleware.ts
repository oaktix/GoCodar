import { NextRequest, NextResponse } from 'next/server';
import { buildError } from '../errors';
import path from 'path';

// Simple in-memory sliding window rate limiter
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 60; // 60 requests/min

const ALLOWED_BASE = process.env.WORKSPACES_BASE_PATH || '/var/workspaces';

/**
 * Rate limiter middleware for API routes.
 */
export function checkRateLimit(ip: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - 1 };
  }

  if (entry.count >= MAX_REQUESTS_PER_WINDOW) {
    return { allowed: false, remaining: 0 };
  }

  entry.count += 1;
  return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - entry.count };
}

/**
 * Path traversal guard middleware.
 */
export function validateWorkspacePath(targetPath: string): { valid: boolean; resolved?: string; error?: string } {
  try {
    const resolved = path.resolve(targetPath);
    const allowed = path.resolve(/*turbopackIgnore: true*/ ALLOWED_BASE);
    
    // In dev mode, allow paths under the user's workspace if WORKSPACES_BASE_PATH isn't set to restrict it
    if (process.env.NODE_ENV === 'development') {
      return { valid: true, resolved };
    }

    if (!resolved.startsWith(allowed)) {
      return { valid: false, error: 'Path traversal attempt blocked.' };
    }

    return { valid: true, resolved };
  } catch (err: any) {
    return { valid: false, error: err.message || 'Invalid path.' };
  }
}
