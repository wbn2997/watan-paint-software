import type { AuthUser } from '../types';
import { apiRequest } from './client';

export type LoginResponse = {
  access_token: string;
  token_type: string;
  user: AuthUser;
};

export type RegisterPayload = {
  full_name: string;
  business_name: string;
  mobile: string;
  email: string;
  password: string;
  confirm_password: string;
};

export function loginRequest(identifier: string, password: string) {
  return apiRequest<LoginResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: { identifier, password },
  });
}

export function registerRequest(payload: RegisterPayload) {
  return apiRequest<AuthUser>('/api/v1/auth/register', {
    method: 'POST',
    body: payload,
  });
}

export function meRequest(token: string) {
  return apiRequest<AuthUser>('/api/v1/auth/me', { token });
}

export function forgotPasswordRequest(email: string) {
  return apiRequest<{ message: string }>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
}

export function validateResetTokenRequest(token: string) {
  return apiRequest<{ valid: boolean; message: string }>(
    `/api/v1/auth/reset-password/validate?token=${encodeURIComponent(token)}`,
  );
}

export function resetPasswordRequest(payload: {
  token: string;
  new_password: string;
  confirm_password: string;
}) {
  return apiRequest<{ message: string }>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: payload,
  });
}
