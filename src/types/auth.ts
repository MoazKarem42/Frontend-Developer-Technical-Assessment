export type UserRole = 'ADMIN' | 'VIEWER';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface SessionInfo {
  user: AuthUser;
  expiresAt: string;
}
