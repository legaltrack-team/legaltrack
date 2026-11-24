import { APIResponse, expect } from '@playwright/test';

export async function readBody(response: APIResponse): Promise<any> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Контракт ошибок ТЗ §5: RFC 7807 (application/problem+json):
 * type, title, status, detail, code, requestId.
 */
export function expectProblem(
  response: APIResponse,
  body: any,
  expectedStatus: number,
): void {
  const contentType = response.headers()['content-type'] ?? '';
  expect(contentType, 'Content-Type должен быть application/problem+json').toContain(
    'application/problem+json',
  );
  expect(body, 'Тело ошибки должно быть JSON-объектом').toBeTruthy();
  expect(typeof body).toBe('object');
  expect(body.status, 'problem.status').toBe(expectedStatus);
  expect(typeof body.type, 'problem.type').toBe('string');
  expect(typeof body.title, 'problem.title').toBe('string');
  expect(typeof body.detail, 'problem.detail').toBe('string');
  expect(body.code, 'problem.code').toBeTruthy();
  expect(typeof body.requestId, 'problem.requestId').toBe('string');
}
