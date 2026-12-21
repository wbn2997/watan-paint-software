import { apiDownload, apiRequest, apiUpload } from './client.js';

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

export function listTinters(token, params = {}) {
  return apiRequest(`/api/v1/tinters${queryString(params)}`, { token });
}

export function getTinter(token, tinterId) {
  return apiRequest(`/api/v1/tinters/${tinterId}`, { token });
}

export function createTinter(token, payload) {
  return apiRequest('/api/v1/tinters', { method: 'POST', token, body: payload });
}

export function updateTinter(token, tinterId, payload) {
  return apiRequest(`/api/v1/tinters/${tinterId}`, { method: 'PUT', token, body: payload });
}

export function deleteTinter(token, tinterId) {
  return apiRequest(`/api/v1/tinters/${tinterId}`, { method: 'DELETE', token });
}

export function importTintersFile(token, file, { dryRun = false } = {}) {
  const path = dryRun ? '/api/v1/tinters/import-file?dry_run=true' : '/api/v1/tinters/import-file';
  return apiUpload(path, { token, file });
}

export function exportTinters(token) {
  return apiDownload('/api/v1/tinters/export', { token, filename: 'watan-tinters.csv' });
}

export function listFormulas(token, params = {}) {
  return apiRequest(`/api/v1/formulas${queryString(params)}`, { token });
}

export function getFormula(token, formulaId) {
  return apiRequest(`/api/v1/formulas/${formulaId}`, { token });
}

export function createFormula(token, payload) {
  return apiRequest('/api/v1/formulas', { method: 'POST', token, body: payload });
}

export function updateFormula(token, formulaId, payload) {
  return apiRequest(`/api/v1/formulas/${formulaId}`, { method: 'PUT', token, body: payload });
}

export function duplicateFormula(token, formulaId) {
  return apiRequest(`/api/v1/formulas/${formulaId}/duplicate`, { method: 'POST', token });
}

export function deleteFormula(token, formulaId) {
  return apiRequest(`/api/v1/formulas/${formulaId}`, { method: 'DELETE', token });
}

export function listFormulaVersions(token, formulaId) {
  return apiRequest(`/api/v1/formulas/${formulaId}/versions`, { token });
}

export function downloadFormulaPdf(token, formulaId, filename) {
  return apiDownload(`/api/v1/formulas/${formulaId}/pdf`, { token, filename });
}

export function getDashboard(token, params = {}) {
  return apiRequest(`/api/v1/dashboard${queryString(params)}`, { token });
}

export function getAnalytics(token) {
  return apiRequest('/api/v1/analytics', { token });
}
