export class ApiError extends Error {
  status: number;
  code?: string;
  businessName?: string;
  accountStatus?: string;

  constructor(
    message: string,
    status: number,
    extras?: { code?: string; businessName?: string; accountStatus?: string },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = extras?.code;
    this.businessName = extras?.businessName;
    this.accountStatus = extras?.accountStatus;
  }
}

type FastApiDetail =
  | string
  | {
      code?: string;
      message?: string;
      status?: string;
      business_name?: string;
    }
  | Array<{ msg?: string; loc?: Array<string | number> }>;

export function parseApiError(status: number, payload: unknown, fallback: string): ApiError {
  if (!payload || typeof payload !== 'object' || !('detail' in payload)) {
    return new ApiError(fallback, status);
  }

  const detail = (payload as { detail: FastApiDetail }).detail;

  if (typeof detail === 'string') {
    return new ApiError(detail, status);
  }

  if (Array.isArray(detail)) {
    const first = detail[0];
    const message = first?.msg?.replace(/^Value error, /i, '') || fallback;
    return new ApiError(message, status);
  }

  if (detail && typeof detail === 'object') {
    return new ApiError(detail.message || fallback, status, {
      code: detail.code,
      businessName: detail.business_name,
      accountStatus: detail.status,
    });
  }

  return new ApiError(fallback, status);
}
