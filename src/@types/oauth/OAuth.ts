import { User } from '../auth/Auth';

export type OAuthProvider = 'google' | 'microsoft' | 'apple';

export interface OAuthProfile {
  provider: OAuthProvider;
  providerId: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  accessToken: string;
  refreshToken?: string;
}

export interface OAuthCallbackResult {
  user: Omit<User, 'password'>;
  accessToken: string;
  refreshToken: string;
  isNewUser: boolean;
}

export interface OAuthTokenResponse {
  success: boolean;
  message: string;
  data: {
    user: Omit<User, 'password'>;
    accessToken: string;
    refreshToken: string;
    isNewUser: boolean;
  };
}
