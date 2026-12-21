import { apiRequest } from './client.js';

export function listStaff(token) {
  return apiRequest('/api/v1/admin/staff', { token });
}

export function createStaff(token, payload) {
  return apiRequest('/api/v1/admin/staff', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateStaff(token, staffId, payload) {
  return apiRequest(`/api/v1/admin/staff/${staffId}`, {
    method: 'PATCH',
    token,
    body: payload,
  });
}

export function activateStaff(token, staffId) {
  return apiRequest(`/api/v1/admin/staff/${staffId}/activate`, {
    method: 'PATCH',
    token,
  });
}

export function deactivateStaff(token, staffId) {
  return apiRequest(`/api/v1/admin/staff/${staffId}/deactivate`, {
    method: 'PATCH',
    token,
  });
}

export function resetStaffPassword(token, staffId, payload) {
  return apiRequest(`/api/v1/admin/staff/${staffId}/reset-password`, {
    method: 'POST',
    token,
    body: payload,
  });
}

export function deleteStaff(token, staffId) {
  return apiRequest(`/api/v1/admin/staff/${staffId}`, {
    method: 'DELETE',
    token,
  });
}
