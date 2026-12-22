export type Role = 'ADMIN' | 'OPERATOR' | 'CITIZEN';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  userId: string;
  name: string;
  role: Role;
}

export interface AdminSession {
  token: string;
  userId: string;
  name: string;
  email: string;
  role: 'ADMIN';
}
