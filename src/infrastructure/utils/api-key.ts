import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export interface ApiKeyCredentials {
  prefix: string;
  secret: string;
  rawKey: string;
}

export function generateApiKeyCredentials(): ApiKeyCredentials {
  const prefix = randomBytes(8).toString('hex');
  const secret = randomBytes(32).toString('hex');

  return {
    prefix,
    secret,
    rawKey: `${prefix}.${secret}`,
  };
}

export function parseApiKey(rawKey: string): ApiKeyCredentials | null {
  const [prefix, secret] = rawKey.split('.');

  if (!prefix || !secret) {
    return null;
  }

  return {
    prefix,
    secret,
    rawKey,
  };
}

function resolveApiKeyPepper(): string {
  // Allow fallback to JWT secret so existing deployments/tests keep working.
  const pepper = process.env.API_KEY_PEPPER || process.env.JWT_SECRET;

  if (!pepper) {
    throw new Error('API_KEY_PEPPER (or JWT_SECRET fallback) must be configured');
  }

  return pepper;
}

export function hashApiKeySecret(secret: string, salt = randomBytes(16).toString('hex')): string {
  const pepper = resolveApiKeyPepper();
  const derivedKey = scryptSync(secret, `${pepper}:${salt}`, 64) as Buffer;

  return `scrypt$16384$8$1$${salt}$${derivedKey.toString('hex')}`;
}

export function verifyApiKeySecret(secret: string, storedHash: string): boolean {
  try {
    const [algorithm, costString, blockSizeString, parallelizationString, salt, hashHex] = storedHash.split('$');

    if (algorithm !== 'scrypt' || !costString || !blockSizeString || !parallelizationString || !salt || !hashHex) {
      return false;
    }

    const pepper = resolveApiKeyPepper();
    const derivedKey = scryptSync(secret, `${pepper}:${salt}`, 64) as Buffer;
    const storedBuffer = Buffer.from(hashHex, 'hex');
    const computedBuffer = Buffer.from(derivedKey);

    if (computedBuffer.length !== storedBuffer.length) {
      return false;
    }

    return timingSafeEqual(computedBuffer, storedBuffer);
  } catch {
    return false;
  }
}