export type Role = 'ADMIN' | 'LAWYER' | 'CLIENT' | 'GUEST';
export type Resource = 'case' | 'document' | 'billing' | 'user';
export type Action = 'create' | 'read' | 'update' | 'delete';

export interface MatrixEntry {
  role: Role;
  resource: Resource;
  action: Action;
  expectedStatus: 200 | 201 | 204 | 401 | 403;
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
}

export const ACCESS_MATRIX: MatrixEntry[] = [
  // --- Ресурс: Case (Дела) ---
  { role: 'ADMIN', resource: 'case', action: 'read', expectedStatus: 200, endpoint: '/api/v1/cases', method: 'GET' },
  { role: 'ADMIN', resource: 'case', action: 'create', expectedStatus: 201, endpoint: '/api/v1/cases', method: 'POST' },
  { role: 'ADMIN', resource: 'case', action: 'delete', expectedStatus: 204, endpoint: '/api/v1/cases/1', method: 'DELETE' },
  
  { role: 'LAWYER', resource: 'case', action: 'read', expectedStatus: 200, endpoint: '/api/v1/cases', method: 'GET' },
  { role: 'LAWYER', resource: 'case', action: 'create', expectedStatus: 201, endpoint: '/api/v1/cases', method: 'POST' },
  { role: 'LAWYER', resource: 'case', action: 'delete', expectedStatus: 403, endpoint: '/api/v1/cases/1', method: 'DELETE' },

  { role: 'CLIENT', resource: 'case', action: 'read', expectedStatus: 200, endpoint: '/api/v1/cases', method: 'GET' },
  { role: 'CLIENT', resource: 'case', action: 'create', expectedStatus: 403, endpoint: '/api/v1/cases', method: 'POST' },
  { role: 'CLIENT', resource: 'case', action: 'delete', expectedStatus: 403, endpoint: '/api/v1/cases/1', method: 'DELETE' },

  { role: 'GUEST', resource: 'case', action: 'read', expectedStatus: 401, endpoint: '/api/v1/cases', method: 'GET' },

  // --- Ресурс: Billing (Счета) ---
  { role: 'ADMIN', resource: 'billing', action: 'read', expectedStatus: 200, endpoint: '/api/v1/billing', method: 'GET' },
  { role: 'LAWYER', resource: 'billing', action: 'read', expectedStatus: 403, endpoint: '/api/v1/billing', method: 'GET' },
  { role: 'CLIENT', resource: 'billing', action: 'read', expectedStatus: 403, endpoint: '/api/v1/billing', method: 'GET' },
];