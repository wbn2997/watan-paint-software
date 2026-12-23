import { apiRequest } from './client.js';

export function loginRequest(identifier, password) {
  return apiRequest('/api/v1/auth/login', {
    method: 'POST',
    body: { identifier, password },
  });
}

export function meRequest(token) {
  return apiRequest('/api/v1/auth/me', { token });
}

export function logoutRequest(token) {
  return apiRequest('/api/v1/auth/logout', { method: 'POST', token });
}

export function forgotPasswordRequest(email) {
  return apiRequest('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: { email },
  });
}

export function validateResetTokenRequest(token) {
  return apiRequest(
    `/api/v1/auth/reset-password/validate?token=${encodeURIComponent(token)}`,
  );
}

export function resetPasswordRequest({ token, new_password, confirm_password }) {
  return apiRequest('/api/v1/auth/reset-password', {
    method: 'POST',
    body: { token, new_password, confirm_password },
  });
}
