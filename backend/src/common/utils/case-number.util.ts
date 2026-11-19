// path: backend/src/common/utils/case-number.util.ts
import { randomBytes } from 'crypto';

const CHARSET = '0123456789';

function generateRandomNum(length: number): string {
  let result = '';
  const bytes = randomBytes(length);
  for (let i = 0; i < length; i++) {
    result += CHARSET[bytes[i] % CHARSET.length];
  }
  return result;
}
export function generateCaseNumber(): string {
  const part1 = new Date().getFullYear();
  const part2 = generateRandomNum(6);
  return `LT-${part1}-${part2}`;
}
