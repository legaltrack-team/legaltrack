import { Role } from '../data/access-matrix';

export function getAuthHeaders(role: Role): Record<string, string> {
  if (role === 'GUEST') {
    return {};
  }
  
  // В будущем заменить на получение реального JWT токена (S0-BE-04)
  return {
    'Authorization': `Bearer mock-jwt-token-for-${role.toLowerCase()}`,
    'X-Test-Role': role,
  };
}