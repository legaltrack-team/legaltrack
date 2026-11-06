import 'dotenv/config';

export default {
  migrations: {
    seed: 'ts-node ./prisma/seed.ts',
  },
  datasource: {
    url: process.env.MIGRATE_DATABASE_URL,
  },
};
