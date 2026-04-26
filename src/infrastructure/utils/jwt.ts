import jwt, { type SignOptions } from 'jsonwebtoken';

interface TokenPayload {
  userId: string;
  email: string;
  role: 'USER' | 'ADMIN';
  tenantId?: string;
  tokenType: 'user';
  iat?: number;
  exp?: number;
}

interface RefreshTokenPayload {
  userId: string;
  tokenId: string;
  sessionId?: string;
  iat?: number;
  exp?: number;
}

export interface MachineTokenPayload {
  clientId: string;
  tenantId?: string;
  scopes: string[];
  tokenType: 'machine';
  iat?: number;
  exp?: number;
}

export function generateAccessToken(
  userId: string,
  email: string,
  role: 'USER' | 'ADMIN',
  tenantId?: string,
): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');

  const expiresIn = (process.env.JWT_ACCESS_TOKEN_EXPIRES_IN || '15m') as SignOptions['expiresIn'];

  return jwt.sign(
    { userId, email, role, tenantId, tokenType: 'user' } as TokenPayload,
    secret,
    { expiresIn },
  );
}

export function generateRefreshToken(userId: string, tokenId: string, sessionId?: string): string {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error('JWT_REFRESH_SECRET is not set');

  const expiresIn = (process.env.JWT_REFRESH_TOKEN_EXPIRES_IN || '7d') as SignOptions['expiresIn'];

  return jwt.sign(
    { userId, tokenId, sessionId } as RefreshTokenPayload,
    secret,
    { expiresIn },
  );
}

export function generateMachineAccessToken(
  clientId: string,
  scopes: string[],
  tenantId?: string,
): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');

  const expiresIn = (process.env.JWT_M2M_TOKEN_EXPIRES_IN || '15m') as SignOptions['expiresIn'];

  return jwt.sign(
    { clientId, scopes, tenantId, tokenType: 'machine' } as MachineTokenPayload,
    secret,
    { expiresIn },
  );
}

export function verifyAccessToken(token: string): TokenPayload {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');

  return jwt.verify(token, secret) as TokenPayload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error('JWT_REFRESH_SECRET is not set');

  return jwt.verify(token, secret) as RefreshTokenPayload;
}

export function verifyMachineAccessToken(token: string): MachineTokenPayload {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');

  return jwt.verify(token, secret) as MachineTokenPayload;
}
