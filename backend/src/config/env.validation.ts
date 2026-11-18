// path: backend/src/config/env.validation.ts
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(16),
  ADMIN_SEED_EMAIL: z.string().email(),
  ADMIN_SEED_PASSWORD: z.string().min(8),
  S3_ACCESS_KEY: z.string(),
  S3_SECRET_KEY: z.string().min(8),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function validate(config: Record<string, unknown>) {
  const result = envSchema.safeParse(config);

  if (!result.success) {
    console.log('❌ Невалидные переменные окружения:');
    console.log(JSON.stringify(result.error.format(), null, 2));
    process.exit(1);
  }

  return result.data;
}
