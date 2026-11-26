// dotenv загружается через --require в ts-node, а не через прямой import
// (чтобы не ломать prisma migrate)

export default {
  migrations: {
    seed: 'ts-node ./prisma/seed.ts',
  },
  datasource: {
    url: process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL,
  },
};
