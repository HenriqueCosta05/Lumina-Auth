import { createHash, randomBytes } from 'node:crypto';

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

export function hashApiKeySecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}