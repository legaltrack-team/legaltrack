import { APIRequestContext, APIResponse } from '@playwright/test';
import { apiPath, absoluteUrl } from '../config';
import { Role } from '../auth/store';

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface RequestOptions {
  method: HttpMethod;
  /** Путь без /api/v1, например /admin/verifications. */
  path: string;
  token?: string;
  data?: unknown;
  /** true — путь уже полный (для /health, /ready). */
  absolute?: boolean;
  multipart?: Record<string, string | { name: string; mimeType: string; buffer: Buffer }>;
}

export async function send(
  request: APIRequestContext,
  options: RequestOptions,
): Promise<APIResponse> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'LegalTrack-E2E/1.0',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const url = options.absolute
    ? absoluteUrl(options.path)
    : apiPath(options.path);

  if (options.multipart) {
    return request.fetch(url, {
      method: options.method,
      headers,
      multipart: options.multipart,
    });
  }

  return request.fetch(url, {
    method: options.method,
    headers,
    data: options.data,
  });
}

/**
 * Один и тот же multipart для всех ролей: ожидаемый статус различается,
 * но тело должно проходить валидацию DTO, чтобы проверялся именно RBAC, а не 400.
 */
export function credentialMultipart(
  role: Role,
  runId: string,
): Record<string, string | { name: string; mimeType: string; buffer: Buffer }> {
  const type =
    role === 'FIRM'
      ? 'LEGAL_SERVICES_LICENSE'
      : role === 'FIRM_LAWYER'
        ? 'ATTESTATION_CERTIFICATE'
        : 'ADVOCATE_LICENSE';

  return {
    type,
    number: `E2E-${runId}`,
    registryNumber: '12345678901234',
    issuedBy: 'E2E test',
    issuedAt: '2020-01-01',
    file: {
      name: 'license.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n'),
    },
  };
}
