import { apiRequest } from './client.js';

export function listCustomers(token, { status, search, page = 1, pageSize = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (status) {
    params.set('status', status);
  }
  if (search) {
    params.set('search', search);
  }
  return apiRequest(`/api/v1/admin/customers?${params.toString()}`, { token });
}

export function listPendingCustomers(token, { search, page = 1, pageSize = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (search) {
    params.set('search', search);
  }
  return apiRequest(`/api/v1/admin/customers/pending?${params.toString()}`, { token });
}

export function listSalesCustomers(token, { search, page = 1, pageSize = 20 } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  if (search) {
    params.set('search', search);
  }
  return apiRequest(`/api/v1/ops/customers?${params.toString()}`, { token });
}

export function getSalesCustomer(token, customerId) {
  return apiRequest(`/api/v1/ops/customers/${customerId}`, { token });
}

export function getCustomer(token, customerId) {
  return apiRequest(`/api/v1/admin/customers/${customerId}`, { token });
}

export function approveCustomer(token, customerId) {
  return apiRequest(`/api/v1/admin/customers/${customerId}/approve`, {
    method: 'PATCH',
    token,
  });
}

export function rejectCustomer(token, customerId, reason) {
  return apiRequest(`/api/v1/admin/customers/${customerId}/reject`, {
    method: 'PATCH',
    token,
    body: { reason },
  });
}

export function blockCustomer(token, customerId) {
  return apiRequest(`/api/v1/admin/customers/${customerId}/block`, {
    method: 'PATCH',
    token,
  });
}

export function unblockCustomer(token, customerId) {
  return apiRequest(`/api/v1/admin/customers/${customerId}/unblock`, {
    method: 'PATCH',
    token,
  });
}
