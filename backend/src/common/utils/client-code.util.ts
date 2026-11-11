// path: backend/src/common/utils/client-code.util.ts
import { randomBytes } from 'crypto';

const CHARSET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * Генерирует случайную строку заданного формата XXXXXXXX из разрешенного набора символов
 */
function generateRandomPart(length: number): string {
  let result = '';
  const bytes = randomBytes(length);
  for (let i = 0; i < length; i++) {
    result += CHARSET[bytes[i] % CHARSET.length];
  }
  return result;
}

/**
 * Возвращает отформатированный код клиента K-XXXX-XXXX
 */
export function generateClientCode(): string {
  const part1 = generateRandomPart(4);
  const part2 = generateRandomPart(4);
  return `K-${part1}-${part2}`;
}
