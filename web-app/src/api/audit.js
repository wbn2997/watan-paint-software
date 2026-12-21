import { apiDownload, apiRequest } from './client.js';

function queryString(params) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

export function listAuditLogs(token, params = {}) {
  return apiRequest(`/api/v1/audit-logs${queryString(params)}`, { token });
}

export function getAuditLog(token, eventId) {
  return apiRequest(`/api/v1/audit-logs/${eventId}`, { token });
}

export function exportAuditLogs(token, params = {}) {
  return apiDownload(`/api/v1/audit-logs/export${queryString(params)}`, {
    token,
    filename: 'watan-audit-trail.csv',
  });
}
