import { Role } from '../auth/store';
import { HttpMethod } from '../api/request';

export type Resource =
  | 'auth'
  | 'dictionaries'
  | 'verification'
  | 'admin'
  | 'audit'
  | 'health'
  | 'cases';

export type Action =
  | 'create'
  | 'read'
  | 'update'
  | 'delete'
  | 'login'
  | 'verify';

export interface MatrixEntry {
  /** Стабильный ID для отчёта и трассировки к ТЗ. */
  id: string;
  role: Role;
  resource: Resource;
  action: Action;
  method: HttpMethod;
  path: string;
  expectedStatus: number;
  /** Ссылка на раздел ТЗ. */
  tz: string;
  body?: unknown;
  /** Тело — multipart-загрузка документа (см. credentialMultipart). */
  multipart?: 'credentials';
  absolute?: boolean;
  requires?: 'storage' | 'admin';
  note?: string;
}

export const MISSING_UUID = '00000000-0000-0000-0000-000000000000';

/**
 * Матрица доступа ТЗ v2.1 §2.2, ограниченная РЕАЛЬНО реализованными
 * эндпоинтами спринта 1: auth, me/credentials, admin/verifications, dictionaries, health.
 *
 * Не включены (ещё нет в backend на develop):
 *  - GET/PATCH /me, POST /me/password;
 *  - GET /me/credentials;
 *  - GET /audit-logs;
 *  - cases/stages/documents/chats/reviews/templates/firm — появятся в S2+.
 * Для них матрица расширяется без изменения раннера.
 */
export const ACCESS_MATRIX: MatrixEntry[] = [
  // ---------------------------------------------------------------------------
  // Справочники — публичное чтение для всех ролей (ТЗ §2.2: «Справочники ... R»)
  // ---------------------------------------------------------------------------
  { id: 'dict.practice-areas.guest', role: 'GUEST', resource: 'dictionaries', action: 'read', method: 'GET', path: '/dictionaries/practice-areas', expectedStatus: 200, tz: '§2.2' },
  { id: 'dict.practice-areas.client', role: 'CLIENT', resource: 'dictionaries', action: 'read', method: 'GET', path: '/dictionaries/practice-areas', expectedStatus: 200, tz: '§2.2' },
  { id: 'dict.practice-areas.lawyer', role: 'PRIVATE_LAWYER', resource: 'dictionaries', action: 'read', method: 'GET', path: '/dictionaries/practice-areas', expectedStatus: 200, tz: '§2.2' },
  { id: 'dict.practice-areas.firm', role: 'FIRM', resource: 'dictionaries', action: 'read', method: 'GET', path: '/dictionaries/practice-areas', expectedStatus: 200, tz: '§2.2' },
  { id: 'dict.practice-areas.admin', role: 'ADMIN', resource: 'dictionaries', action: 'read', method: 'GET', path: '/dictionaries/practice-areas', expectedStatus: 200, tz: '§2.2' },
  { id: 'dict.case-types.guest', role: 'GUEST', resource: 'dictionaries', action: 'read', method: 'GET', path: '/dictionaries/case-types', expectedStatus: 200, tz: '§2.2' },
  { id: 'dict.case-types.lawyer', role: 'PRIVATE_LAWYER', resource: 'dictionaries', action: 'read', method: 'GET', path: '/dictionaries/case-types', expectedStatus: 200, tz: '§2.2' },

  // ---------------------------------------------------------------------------
  // Health — публичные проверки живости (ТЗ §5; исключены из /api/v1)
  // ---------------------------------------------------------------------------
  { id: 'health.liveness.guest', role: 'GUEST', resource: 'health', action: 'read', method: 'GET', path: '/health', expectedStatus: 200, absolute: true, tz: '§5' },
  { id: 'health.readiness.guest', role: 'GUEST', resource: 'health', action: 'read', method: 'GET', path: '/ready', expectedStatus: 200, absolute: true, tz: '§5' },

  // ---------------------------------------------------------------------------
  // Auth — публичные эндпоинты и их негативные сценарии (ТЗ §3.1, §5)
  // Позитивные регистрация/логин вынесены в globalSetup, чтобы не расходовать лимит 5/мин.
  // ---------------------------------------------------------------------------
  { id: 'auth.login.bad-credentials', role: 'GUEST', resource: 'auth', action: 'login', method: 'POST', path: '/auth/login', expectedStatus: 401, tz: '§3.1', body: { email: 'nobody@example.com', password: 'WrongPassw0rd!' } },
  { id: 'auth.refresh.invalid-token', role: 'GUEST', resource: 'auth', action: 'login', method: 'POST', path: '/auth/refresh', expectedStatus: 401, tz: '§3.1', body: { refreshToken: 'invalid' } },
  { id: 'auth.logout.invalid-token', role: 'GUEST', resource: 'auth', action: 'login', method: 'POST', path: '/auth/logout', expectedStatus: 200, tz: '§3.1', body: { refreshToken: 'invalid' }, note: 'идемпотентный logout: неизвестный refresh не раскрывает ошибку' },
  { id: 'auth.forgot.unknown-email', role: 'GUEST', resource: 'auth', action: 'login', method: 'POST', path: '/auth/password/forgot', expectedStatus: 200, tz: '§3.1', body: { email: 'nobody@example.com' }, note: 'не раскрываем существование email' },
  { id: 'auth.reset.invalid-token', role: 'GUEST', resource: 'auth', action: 'login', method: 'POST', path: '/auth/password/reset', expectedStatus: 400, tz: '§3.1', body: { token: 'invalid', newPassword: 'NewPassw0rd!' } },
  { id: 'auth.verify-email.unknown-user', role: 'GUEST', resource: 'auth', action: 'verify', method: 'POST', path: '/auth/verify-email', expectedStatus: 400, tz: '§3.1', body: { email: 'nobody@example.com', code: '0000' } },
  { id: 'auth.2fa.setup.invalid-temp-token', role: 'GUEST', resource: 'auth', action: 'login', method: 'POST', path: '/auth/2fa/setup', expectedStatus: 401, tz: '§3.1', body: { tempToken: 'invalid' } },
  { id: 'auth.2fa.verify.invalid-temp-token', role: 'GUEST', resource: 'auth', action: 'login', method: 'POST', path: '/auth/2fa/verify', expectedStatus: 401, tz: '§3.1', body: { tempToken: 'invalid', code: '000000' } },

  // ---------------------------------------------------------------------------
  // Admin: очередь верификации (ТЗ §2.2 «Заявка на верификацию», §3.2, §5)
  // GUEST → 401, остальные не-ADMIN → 403, ADMIN → 200/404.
  // ---------------------------------------------------------------------------
  { id: 'admin.verifications.list.guest', role: 'GUEST', resource: 'admin', action: 'read', method: 'GET', path: '/admin/verifications', expectedStatus: 401, tz: '§2.2' },
  { id: 'admin.verifications.list.client', role: 'CLIENT', resource: 'admin', action: 'read', method: 'GET', path: '/admin/verifications', expectedStatus: 403, tz: '§2.2', note: 'чужая админ-очередь: запрещённое действие' },
  { id: 'admin.verifications.list.lawyer', role: 'PRIVATE_LAWYER', resource: 'admin', action: 'read', method: 'GET', path: '/admin/verifications', expectedStatus: 403, tz: '§2.2' },
  { id: 'admin.verifications.list.firm', role: 'FIRM', resource: 'admin', action: 'read', method: 'GET', path: '/admin/verifications', expectedStatus: 403, tz: '§2.2' },
  { id: 'admin.verifications.list.admin', role: 'ADMIN', resource: 'admin', action: 'read', method: 'GET', path: '/admin/verifications', expectedStatus: 200, tz: '§2.2', requires: 'admin' },
  { id: 'admin.verifications.approve.guest', role: 'GUEST', resource: 'admin', action: 'update', method: 'POST', path: `/admin/verifications/${MISSING_UUID}/approve`, expectedStatus: 401, tz: '§2.2' },
  { id: 'admin.verifications.approve.client', role: 'CLIENT', resource: 'admin', action: 'update', method: 'POST', path: `/admin/verifications/${MISSING_UUID}/approve`, expectedStatus: 403, tz: '§2.2', note: 'чужая заявка: запрещённое действие' },
  { id: 'admin.verifications.approve.lawyer', role: 'PRIVATE_LAWYER', resource: 'admin', action: 'update', method: 'POST', path: `/admin/verifications/${MISSING_UUID}/approve`, expectedStatus: 403, tz: '§2.2' },
  { id: 'admin.verifications.approve.firm', role: 'FIRM', resource: 'admin', action: 'update', method: 'POST', path: `/admin/verifications/${MISSING_UUID}/approve`, expectedStatus: 403, tz: '§2.2' },
  { id: 'admin.verifications.approve.admin-missing', role: 'ADMIN', resource: 'admin', action: 'update', method: 'POST', path: `/admin/verifications/${MISSING_UUID}/approve`, expectedStatus: 404, tz: '§2.2', requires: 'admin', note: 'несуществующий объект → 404, существование не раскрываем' },
  { id: 'admin.verifications.reject.firm', role: 'FIRM', resource: 'admin', action: 'update', method: 'POST', path: `/admin/verifications/${MISSING_UUID}/reject`, expectedStatus: 403, tz: '§2.2', body: { reason: 'e2e' } },
  { id: 'admin.verifications.suspend.lawyer', role: 'PRIVATE_LAWYER', resource: 'admin', action: 'update', method: 'POST', path: `/admin/verifications/${MISSING_UUID}/suspend`, expectedStatus: 403, tz: '§2.2', body: { reason: 'e2e' } },

  // ---------------------------------------------------------------------------
  // Документы о квалификации (ТЗ §2.2 «Заявка на верификацию», §3.1)
  // POST /me/credentials доступен только PRIVATE_LAWYER / FIRM / FIRM_LAWYER.
  // ---------------------------------------------------------------------------
  { id: 'me.credentials.create.guest', role: 'GUEST', resource: 'verification', action: 'create', method: 'POST', path: '/me/credentials', expectedStatus: 401, tz: '§2.2', multipart: 'credentials' },
  { id: 'me.credentials.create.client', role: 'CLIENT', resource: 'verification', action: 'create', method: 'POST', path: '/me/credentials', expectedStatus: 403, tz: '§2.2', multipart: 'credentials', note: 'клиент не юрист: запрещённое действие' },
  { id: 'me.credentials.create.admin', role: 'ADMIN', resource: 'verification', action: 'create', method: 'POST', path: '/me/credentials', expectedStatus: 403, tz: '§2.2', multipart: 'credentials', note: 'админ не подаёт заявку на верификацию' },
  { id: 'me.credentials.create.lawyer', role: 'PRIVATE_LAWYER', resource: 'verification', action: 'create', method: 'POST', path: '/me/credentials', expectedStatus: 201, tz: '§2.2', multipart: 'credentials', requires: 'storage' },
  { id: 'me.credentials.create.firm', role: 'FIRM', resource: 'verification', action: 'create', method: 'POST', path: '/me/credentials', expectedStatus: 201, tz: '§2.2', multipart: 'credentials', requires: 'storage' },
  { id: 'me.credentials.create.firm-lawyer', role: 'FIRM_LAWYER', resource: 'verification', action: 'create', method: 'POST', path: '/me/credentials', expectedStatus: 201, tz: '§2.2', multipart: 'credentials', requires: 'storage', note: 'нет фабрики FIRM_LAWYER в S1 — строка пропускается до появления /firm/members' },

  // ---------------------------------------------------------------------------
  // Audit API (ТЗ §5, §6) — будет добавлена строка, когда backend отдаст GET /audit-logs:
  // { id: 'audit.logs.client', role: 'CLIENT', ..., path: '/audit-logs', expectedStatus: 403 },
  // { id: 'audit.logs.lawyer', role: 'PRIVATE_LAWYER', ..., expectedStatus: 200 },
  // { id: 'audit.logs.admin', role: 'ADMIN', ..., expectedStatus: 200 },
  // ---------------------------------------------------------------------------
];
