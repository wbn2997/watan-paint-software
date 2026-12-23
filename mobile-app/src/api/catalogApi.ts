import type {
  ClearHistoryResponse,
  CustomerDashboard,
  CustomerCustomMix,
  CustomerCustomMixListResponse,
  CustomerFormula,
  CustomerTinterListResponse,
  FavoriteResponse,
  FavoriteTinterResponse,
  HistoryListResponse,
  ShadeListResponse,
} from '../types/catalog';
import { strings } from '../constants/strings';
import { apiRequest, getApiUrl } from './client';
import { ApiError, parseApiError } from './errors';

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      search.set(key, String(value));
    }
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

export function customerDashboardRequest(token: string) {
  return apiRequest<CustomerDashboard>('/api/v1/customer/dashboard', { token });
}

export function listCustomerTintersRequest(
  token: string,
  params: { search?: string; unit?: string; system_type?: string; page?: number; page_size?: number } = {},
) {
  return apiRequest<CustomerTinterListResponse>(`/api/v1/customer/tinters${queryString(params)}`, { token });
}

export function listCustomerCustomMixesRequest(token: string) {
  return apiRequest<CustomerCustomMixListResponse>('/api/v1/customer/custom-mixes', { token });
}

export function customerCustomMixRequest(token: string, mixId: string) {
  return apiRequest<CustomerCustomMix>(`/api/v1/customer/custom-mixes/${mixId}`, { token });
}

export function saveCustomerCustomMixRequest(
  token: string,
  payload: { name: string; lines: Array<{ tinter_id: string; weight_g: number }> },
  mixId?: string,
) {
  return apiRequest<CustomerCustomMix>(
    mixId ? `/api/v1/customer/custom-mixes/${mixId}` : '/api/v1/customer/custom-mixes',
    { method: mixId ? 'PUT' : 'POST', token, body: payload },
  );
}

export function deleteCustomerCustomMixRequest(token: string, mixId: string) {
  return apiRequest<void>(`/api/v1/customer/custom-mixes/${mixId}`, { method: 'DELETE', token });
}

export function favoriteCustomMixRequest(token: string, mixId: string) {
  return apiRequest<CustomerCustomMix>(`/api/v1/customer/custom-mixes/${mixId}/favorite`, {
    method: 'POST',
    token,
  });
}

export function unfavoriteCustomMixRequest(token: string, mixId: string) {
  return apiRequest<CustomerCustomMix>(`/api/v1/customer/custom-mixes/${mixId}/favorite`, {
    method: 'DELETE',
    token,
  });
}

export function searchShadesRequest(
  token: string,
  params: { search?: string; brand?: string; page?: number; page_size?: number } = {},
) {
  return apiRequest<ShadeListResponse>(`/api/v1/customer/shades${queryString(params)}`, { token });
}

export function customerFormulaRequest(token: string, formulaId: string, targetVolume?: number) {
  return apiRequest<CustomerFormula>(
    `/api/v1/customer/formulas/${formulaId}${queryString({ target_volume: targetVolume })}`,
    { token },
  );
}

export function scaleFormulaRequest(token: string, formulaId: string, targetVolume: number) {
  return apiRequest<CustomerFormula>(`/api/v1/customer/formulas/${formulaId}/scale`, {
    method: 'POST',
    token,
    body: { target_volume: targetVolume },
  });
}

export function favoritesRequest(token: string) {
  return apiRequest<ShadeListResponse>('/api/v1/customer/favorites', { token });
}

export function addFavoriteRequest(token: string, formulaId: string) {
  return apiRequest<FavoriteResponse>(`/api/v1/customer/favorites/${formulaId}`, {
    method: 'POST',
    token,
  });
}

export function removeFavoriteRequest(token: string, formulaId: string) {
  return apiRequest<FavoriteResponse>(`/api/v1/customer/favorites/${formulaId}`, {
    method: 'DELETE',
    token,
  });
}

export function favoriteTintersRequest(
  token: string,
  params: { search?: string; system_type?: string } = {},
) {
  return apiRequest<CustomerTinterListResponse>(
    `/api/v1/customer/favorite-tinters${queryString(params)}`,
    { token },
  );
}

export function addFavoriteTinterRequest(token: string, tinterId: string) {
  return apiRequest<FavoriteTinterResponse>(`/api/v1/customer/favorite-tinters/${tinterId}`, {
    method: 'POST',
    token,
  });
}

export function removeFavoriteTinterRequest(token: string, tinterId: string) {
  return apiRequest<FavoriteTinterResponse>(`/api/v1/customer/favorite-tinters/${tinterId}`, {
    method: 'DELETE',
    token,
  });
}

export function historyRequest(token: string) {
  return apiRequest<HistoryListResponse>('/api/v1/customer/history', { token });
}

export function clearHistoryRequest(token: string) {
  return apiRequest<ClearHistoryResponse>('/api/v1/customer/history', {
    method: 'DELETE',
    token,
  });
}

export function customerProfileRequest(token: string) {
  return apiRequest('/api/v1/customers/me', { token });
}

async function fetchPdf(
  token: string,
  url: string,
  fallbackFilename: string,
): Promise<{ bytes: ArrayBuffer; filename: string }> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/pdf',
      },
    });
  } catch {
    throw new ApiError(strings.networkError, 0);
  }
  if (!response.ok) {
    const text = await response.text();
    let payload: unknown = { detail: text };
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = { detail: text };
    }
    throw parseApiError(response.status, payload, strings.genericError);
  }
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename=([^;]+)/i);
  const filename = match?.[1]?.replace(/"/g, '') || fallbackFilename;
  return { bytes: await response.arrayBuffer(), filename };
}

export function fetchFormulaPdf(token: string, formulaId: string, targetVolume: number) {
  const url = `${getApiUrl()}/api/v1/customer/formulas/${formulaId}/pdf${queryString({
    target_volume: targetVolume,
  })}`;
  return fetchPdf(token, url, `formula-${formulaId}.pdf`);
}

export function fetchCustomMixPdf(token: string, mixId: string) {
  const url = `${getApiUrl()}/api/v1/customer/custom-mixes/${mixId}/pdf`;
  return fetchPdf(token, url, `custom-mix-${mixId}.pdf`);
}
