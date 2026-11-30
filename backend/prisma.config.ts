import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnvFile } from 'node:process';

const configuredUrl = process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL;
const envFile = join(__dirname, '.env');
if (existsSync(envFile)) loadEnvFile(envFile);

export default {
  migrations: {
    seed: 'ts-node ./prisma/seed.ts',
  },
  datasource: {
    url: configuredUrl || process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL,
  },
};
