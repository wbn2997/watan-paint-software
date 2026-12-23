import { apiRequest } from './client.js';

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

export function listBrands(token, params = {}) {
  return apiRequest(`/api/v1/brands${queryString(params)}`, { token });
}

export function createBrand(token, payload) {
  return apiRequest('/api/v1/brands', { method: 'POST', token, body: payload });
}

export function updateBrand(token, brandId, payload) {
  return apiRequest(`/api/v1/brands/${brandId}`, { method: 'PUT', token, body: payload });
}

export function deleteBrand(token, brandId) {
  return apiRequest(`/api/v1/brands/${brandId}`, { method: 'DELETE', token });
}
