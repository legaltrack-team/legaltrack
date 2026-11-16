# LegalTrack E2E — auth, права доступа и аудит (S1-QA-01, S1-QA-02)

API + UI тесты Playwright для задач **S1-QA-01 «Тесты регистрации и входа» #46**
и **S1-QA-02 «Права доступа и аудит» #47**.
Проверяют матрицу доступа ТЗ v2.1 §2.2 на реализованных эндпоинтах спринта 1,
разграничение 401/403/404, аудит-лог ТЗ §6/§12 и auth-сценарии ТЗ §3.1:
регистрацию, вход, токены, сброс пароля, согласие и clientCode.

API-тесты браузеры **не используют** (`request`-контексты). UI-тесты регистрации
запускаются отдельным конфигом и требуют Chromium.

## Что покрыто

| Критерий приёмки | Где | Как проверяется |
|---|---|---|
| Матрица доступа §2.2 прогоняется по эндпоинтам спринта | `tests/access-matrix.spec.ts`, `src/data/access-matrix.ts` | data-driven: роль × метод × путь × ожидаемый статус |
| Чужие объекты → 404, запрещённые действия → 403 | `tests/idor.spec.ts`, матрица | CLIENT/LAWYER/FIRM → admin-эндпоинты = 403; несуществующий объект у ADMIN = 404; подделанный JWT = 401 |
| Аудит: запись на каждую мутацию, diff без ПДн | `tests/audit.spec.ts` | REGISTER_CLIENT / VERIFY_EMAIL / LOGIN_SUCCESS / PASSWORD_RESET_REQUESTED (+ документы при `E2E_S3=1`) |
| Аудит: UPDATE/DELETE на `audit_log` запрещены | `tests/audit.spec.ts` | проверка привилегий + реальные UPDATE/DELETE под `app_role` |
| Целостность hash-цепочки | `tests/audit.spec.ts` | `prev_hash` = `hash` предыдущей записи |
| Позитив/негатив по всем auth-эндпоинтам | `tests/auth.spec.ts` | register client/lawyer/firm, verify-email, login, refresh, logout, forgot/reset/set-password, 2FA |
| Регистрация без согласия → 400 | `tests/auth.spec.ts` | DTO `consent`/`consentVersion` + 400 RFC 7807 |
| UserConsent с версией и IP | `tests/auth.spec.ts` | запрос к `user_consents` под `app_role` |
| clientCode: формат и уникальность | `tests/auth.spec.ts` | regex `K-XXXX-XXXX`, запрет I/L/O/0/1, `COUNT(DISTINCT)` в БД |
| Refresh reuse отзывает семейство | `tests/auth.spec.ts` | refresh → reuse → 401, новый refresh семейства → 401 |
| UI: чекбокс, /terms, /privacy, ошибки полей | `tests/ui/auth-registration.spec.ts` | Playwright + Chromium, 360px |

## Требования

- **Node.js ≥ 22** (в `backend/package.json`: `engines.node >= 22`).
- **PostgreSQL 16** — для audit-тестов и проверок UserConsent/clientCode.
- Запущенный backend на `http://127.0.0.1:3000` (или свой `E2E_BASE_URL`).
- Для UI-тестов — frontend на `http://localhost:5173` (Vite) и Chromium.
- Для `E2E_S3=1` — S3/MinIO и бакет из `S3_BUCKET`.

Backend поднимается по `backend/README.md` (`docker compose up -d`, миграции, сид, `pnpm run start:dev`).

Тест-кейсы S1-QA-01 с трассировкой на автотесты — в [`TEST-CASES-AUTH.md`](./TEST-CASES-AUTH.md).

## Установка и запуск

```bash
cd e2e

# Node 22+ и пакетный менеджер
node -v                 # должно быть >= 22
npm install             # или: corepack enable pnpm && pnpm install

cp .env.example .env    # заполните E2E_ADMIN_*, E2E_DATABASE_URL
```

```bash
npm test                # API-тесты
npm run test:auth       # только auth-сценарии
npm run test:matrix     # только матрица доступа
npm run test:idor       # только 401/403/404
npm run test:audit      # только аудит (нужен E2E_DATABASE_URL)
npm run test:list       # список API-тестов без запуска
npm run typecheck       # проверка типов

# UI-тесты (нужен Chromium и зависимости frontend)
(cd ../frontend && npm ci)
npx playwright install chromium
npm run test:ui
```

`npm run test:ui` сам поднимает Vite из `../frontend` (webServer), если он ещё не запущен.
Для API-тестов браузеры не нужны; `npx playwright install` нужен только для UI.

`globalSetup` сам:
1. проверяет `GET /health`;
2. регистрирует CLIENT, PRIVATE_LAWYER, FIRM (уникальные email на прогон);
3. логинится и складывает токены в `.auth/tokens.json` (не коммитится);
4. для ADMIN выполняет логин + 2FA: при первом прогоне настраивает TOTP,
   при повторном берёт секрет из `E2E_ADMIN_TOTP_SECRET` или из БД.

## Переменные окружения

| Переменная | Обязательна | Назначение |
|---|---|---|
| `E2E_BASE_URL` | нет | URL backend, по умолчанию `http://127.0.0.1:3000` |
| `E2E_FRONTEND_URL` | для UI | URL Vite, по умолчанию `http://localhost:5173` |
| `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD` | для admin-кейсов | учётка из `ADMIN_SEED_EMAIL/PASSWORD` backend |
| `E2E_ADMIN_TOKEN` | нет | готовый access-token админа (вместо логина/2FA) |
| `E2E_ADMIN_TOTP_SECRET` | нет | base32-секрет TOTP для повторных прогонов на той же БД |
| `E2E_DATABASE_URL` | для audit | PostgreSQL **под `app_role`**, не migrator/superuser |
| `E2E_S3` | нет | `1` — включить успешные загрузки документов |

> **Важно:** `E2E_DATABASE_URL` должен использовать `app_role`. Если подключиться
> под владельцем таблицы, тест запрета `UPDATE/DELETE` будет **пропущен**, чтобы
> случайно не изменить аудит.

## Структура

```
e2e/
├─ global-setup.ts          # health-check, регистрация ролей, admin 2FA, .auth/tokens.json
├─ playwright.config.ts     # API, workers=1
├─ playwright.ui.config.ts  # UI, Chromium + webServer Vite
├─ src/
│  ├─ config.ts             # .env, baseURL, пути
│  ├─ api/request.ts        # обёртка над request + multipart документа
│  ├─ api/problem.ts        # проверка RFC 7807
│  ├─ auth/store.ts         # типы ролей и сохранение токенов
│  ├─ auth/totp.ts          # TOTP без внешних зависимостей
│  ├─ data/access-matrix.ts # матрица §2.2 по эндпоинтам S1
│  └─ api/…                 # HTTP-обёртка и проверка RFC 7807
└─ tests/
   ├─ access-matrix.spec.ts
   ├─ idor.spec.ts
   ├─ audit.spec.ts
   ├─ auth.spec.ts
   └─ ui/
      └─ auth-registration.spec.ts
```

## Известные ограничения S1

- В backend на `develop` ещё **нет** `/me`, `GET /me/credentials`, `/audit-logs`,
  `cases`, `documents`, `firm/members` — эти строки в матрицу не добавлены.
- Роль `FIRM_LAWYER` нельзя создать публичной регистрацией (нет `POST /firm/members`),
  поэтому её строка матрицы пропускается.
- Классический IDOR «чужое дело → 404» помечен `fixme` до появления объектных
  эндпоинтов S2/S3: сейчас 404 отдаёт сам Nest-роутер, и тест ничего бы не проверял.
- Найденные расхождения backend с ТЗ — в [`KNOWN-BACKEND-GAPS.md`](./KNOWN-BACKEND-GAPS.md).
  Тесты матрицы **намеренно красные** на этих местах: они фиксируют требование 403,
  пока `RolesGuard` не подключён.
- `set-password` (позитивный кейс) помечен `fixme`: в S1 нет `POST /firm/members`,
  который выдаёт валидный токен приглашённому работнику.
- Проверки UserConsent/clientCode в БД требуют `E2E_DATABASE_URL` под `app_role`;
  без него соответствующие тесты помечаются skip, а не падают.

## CI

Файл `e2e/.github/workflows/e2e-ci.yml` лежит внутри `e2e/` и **не запускается GitHub**:
workflow должны находиться в `.github/workflows` в корне репозитория. Содержимое
подготовлено так, чтобы его можно было перенести в корень без изменений. В нём два
job'а: `api` (при наличии `E2E_BASE_URL`) и `ui` (Chromium + Vite, без backend).
