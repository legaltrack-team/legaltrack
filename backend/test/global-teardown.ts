// path: backend/test/global-teardown.ts
export default async () => {
  if (global.__DB_CONTAINER__) {
    console.log('\n[E2E Teardown] Останавливаем контейнер PostgreSQL...');
    await global.__DB_CONTAINER__.stop();
  }
};
