# Документация по задаче 2: Настройка Prisma и тестовой БД

**Задача:** Подключить Prisma 7, настроить TransactionContext, роли БД и E2E тесты с Testcontainers.  
**Стек:** Prisma 7, PostgreSQL 16, pg, Testcontainers.  
**Связанные документы:** ADR-001.

## 🎯 Что было сделано

В рамках задачи был настроен слой доступа к данным в соответствии с ограничениями и правилами ADR-001.

### 1. Prisma и база данных (ADR-001)
- Установлена Prisma ORM строго версии 7.10.1 для сохранения совместимости команд и миграций[cite: 2].
- База данных поднимается через `docker-compose.yml` (PostgreSQL 16).
- Инициализирован скрипт `docker/init-roles.sql`, который создает две роли: `migrator` (для миграций) и `app_role` (для работы приложения)[cite: 2]. Приложению ограничены права на схему, настроены `ALTER DEFAULT PRIVILEGES`.

### 2. TransactionContext и PrismaService
- Реализован паттерн для прозрачного прокидывания транзакций через слои. 
- Создан `TransactionContext` (`src/database/transaction.context.ts`) на базе `AsyncLocalStorage`.
- Создан `PrismaService` (`src/database/prisma.service.ts`), который наследует `PrismaClient` и инициализируется с адаптером `@prisma/adapter-pg`.
- Репозитории приложения будут вызывать `this.prisma.client` — геттер автоматически вернет либо объект текущей транзакции `tx`, либо дефолтный `PrismaClient`[cite: 2].

### 3. Механизм сидирования (Seed)
- Добавлен скрипт `prisma/seed.ts`, который выполняется под ролью `app_role`.
- Реализовано создание первого системного администратора. В дальнейшем сюда будут добавлены системные справочники и шаблоны дел (ТЗ §4.2, §4.3)[cite: 1, 2].

### 4. Harness для E2E тестов
- Подключены `@testcontainers/postgresql`.
- Настроены глобальные хуки для Jest (`test/global-setup.ts`, `test/global-teardown.ts`), которые перед запуском всех тестов:
  1. Поднимают чистый контейнер Postgres 16.
  2. Подменяют `DATABASE_URL`.
  3. Накатывают миграции (`prisma migrate deploy`).
  4. Выполняют сидирование (`prisma db seed`).
- Обновлен `app.e2e-spec.ts` для тестирования эндпоинта `/health` и `/ready` на реальной, автоматически поднимаемой базе.

## 🚀 Как запустить и протестировать

1. **Запуск БД для локальной разработки:**
   ```bash
   docker compose up -d
   ```
2. **Создание и применение миграций (выполняется под ролью migrator):**
    Измените временно `DATABASE_URL` на `migrator`, затем:
    ```Bash
    npx prisma migrate dev --name <migration_name>
    ```

3. **Запуск сидирования:**
    ```Bash
    npx prisma db seed
    ```

4. **Запуск E2E тестов (поднимают изолированную базу автоматически):**
    ```Bash
    pnpm run test:e2e
    ```
