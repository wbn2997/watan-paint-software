const API_URL = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8001').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status, extras = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = extras.code;
  }
}

function parseError(status, payload, fallback) {
  const detail = payload?.detail;
  if (typeof detail === 'string') {
    return new ApiError(detail, status);
  }
  if (Array.isArray(detail)) {
    return new ApiError(detail[0]?.msg?.replace(/^Value error, /i, '') || fallback, status);
  }
  if (detail && typeof detail === 'object') {
    return new ApiError(detail.message || fallback, status, { code: detail.code });
  }
  return new ApiError(fallback, status);
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Unable to reach the WATAN server. Check that the API is running.', 0);
  }

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  const payload = text ? safeJson(text) : null;
  if (!response.ok) {
    throw parseError(response.status, payload, 'Something went wrong. Please try again.');
  }
  return payload;
}

export async function apiDownload(path, { token, filename } = {}) {
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { headers });
  } catch {
    throw new ApiError('Unable to reach the WATAN server. Check that the API is running.', 0);
  }
  if (!response.ok) {
    const text = await response.text();
    throw parseError(response.status, text ? safeJson(text) : null, 'Unable to download the file.');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'download';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function apiUpload(path, { token, file }) {
  const headers = { Accept: 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const body = new FormData();
  body.append('file', file);
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers,
      body,
    });
  } catch {
    throw new ApiError('Unable to reach the WATAN server. Check that the API is running.', 0);
  }
  const text = await response.text();
  const payload = text ? safeJson(text) : null;
  if (!response.ok) {
    throw parseError(response.status, payload, 'Unable to import the file.');
  }
  return payload;
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text };
  }
}

export function getApiUrl() {
  return API_URL;
}
