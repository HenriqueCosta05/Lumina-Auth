import jwt from 'jsonwebtoken';

interface TokenPayload {
  userId: string;
  email: string;
  iat?: number;
  exp?: number;
}

interface RefreshTokenPayload {
  userId: string;
  tokenId: string;
  iat?: number;
  exp?: number;
}

export function generateAccessToken(userId: string, email: string): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET is not set');

  const expiresIn = process.env.JWT_ACCESS_TOKEN_EXPIRES_IN || '15m';

  return jwt.sign(
    { userId, email } as TokenPayload,
    secret,
    { expiresIn: expiresIn as any }, // eslint-disable-line @typescript-eslint/no-explicit-any
  );
}

export function generateRefreshToken(userId: string, tokenId: string): string {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error('JWT_REFRESH_SECRET is not set');

  const expiresIn = process.env.JWT_REFRESH_TOKEN_EXPIRES_IN || '7d';

  return jwt.sign(
    { userId, tokenId } as RefreshTokenPayload,
    secret,
    { expiresIn: expiresIn as any }, // eslint-disable-line @typescript-eslint/no-explicit-any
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
