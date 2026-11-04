# ADR-002. Структура модулей и правила зависимостей

**Статус:** Предложено (на ревью BE-1, FE-1) · **Дата:** 20.10.2026 · **Автор:** Teamlead · **Связано с:** ТЗ v2.0 §8.1–8.2, §9.1; ADR-001

## Контекст

Бэкенд — модульный монолит на NestJS, фронтенд — SPA на Vue 3. В команде 4 разработчика, которые с первого спринта работают параллельно в разных модулях. Без явных правил зависимости быстро становятся циклическими: модуль дел начинает импортировать репозиторий чата, страница — внутренности чужой фичи, домен — Prisma. Правила должны проверяться автоматически в CI, а не только на ревью.

## Решение

1. **Бэкенд** — модули по bounded contexts, внутри каждого модуля четыре слоя. Модули общаются только через публичный API (`index.ts`) или доменные события.
2. **Фронтенд** — Feature-Sliced Design: шесть слоёв, импорт только вниз, слайс доступен только через `index.ts`.
3. **Проверка** — `eslint-plugin-boundaries` на BE и FE; нарушение правил роняет CI.

---

## Часть 1. Бэкенд

### 1.1. Модули и владение данными

Каждая таблица принадлежит ровно одному модулю. Писать в таблицу может только модуль-владелец.

| Модуль | Ответственность | Владеет сущностями |
|---|---|---|
| `audit` | Запись и проверка аудит-лога | `AuditLog` |
| `dictionaries` | Сферы права, типы дел | `PracticeArea`, `CaseType` |
| `users` | Пользователи, профили, код клиента, обезличивание | `User`, `LawyerProfile`, `LawyerPracticeArea`, `NotificationPreference` |
| `auth` | Регистрация, вход, токены, 2FA | `RefreshToken` |
| `verification` | Документы о квалификации, модерация, перепроверка | `Credential` |
| `firms` | Контора, работники, статистика | `Firm`, `FirmPracticeArea` |
| `templates` | Шаблоны процессов, модерация, версии | `ProcessTemplate`, `ProcessTemplateStage` |
| `cases` | Дела, state machine, привязка клиента, назначение | `Case`, `ClientLinkRequest`, `CaseAssignment` |
| `stages` | Этапы дела | `CaseStage` |
| `documents` | Документы дела, проверка, антивирус, хранилище | `Document` |
| `chat` | Чаты, сообщения, WS-gateway, заморозка | `Chat`, `ChatMessage`, `ChatReadMarker` |
| `reviews` | Отзывы, рейтинг | `Review` |
| `catalog` | Публичный поиск и профили (только чтение) | — (read model) |
| `notifications` | Email, очереди, шаблоны писем | `Notification` |
| `admin` | Админские сценарии поверх других модулей | — |

### 1.2. Структура модуля

```
modules/cases/
├─ index.ts                 # ПУБЛИЧНЫЙ API модуля — единственная точка входа извне
├─ cases.module.ts
├─ presentation/            # controllers, gateways, DTO, swagger
├─ application/             # use-cases, facade, event handlers, порты (интерфейсы)
├─ domain/                  # сущности, value objects, state machine, политики, события, интерфейсы репозиториев
└─ infrastructure/          # Prisma-репозитории, адаптеры (S3, SMTP, ClamAV), маппинг
```

`index.ts` экспортирует только:
- `CasesModule`;
- фасад для других модулей (`CasesFacade`) — методы application-слоя, возвращающие DTO, а не доменные сущности;
- доменные события модуля (`CaseStatusChanged`, `CaseReassigned`, …);
- публичные типы (идентификаторы, enum статусов).

Пример для модуля verification (модерация квалификации):
`modules/verification/index.ts` экспортирует:
- `VerificationModule`;
- `VerificationFacade`;
- доменные события модуля: `CredentialSubmitted`, `CredentialApproved`, `CredentialRejected`;
- публичные типы (`CredentialId`, `CredentialStatus enum`).

### 1.3. Правила слоёв внутри модуля

```
presentation ──► application ──► domain ◄── infrastructure
```

| Слой | Может импортировать | Не может импортировать |
|---|---|---|
| `presentation` | `application`, `domain` (только типы и enum), `common` | `infrastructure` |
| `application` | `domain`, `common`, публичные API других модулей | `presentation`, `infrastructure` (только через порты/DI-токены) |
| `domain` | только `domain` своего модуля и `common/domain` (базовые классы, Result, ошибки) | `@nestjs/*`, `@prisma/*`, любые IO-библиотеки, другие модули |
| `infrastructure` | `domain`, `application` (порты), `common`, `@prisma/*`, SDK | `presentation` |

Связывание `интерфейс репозитория → Prisma-реализация` — только в `cases.module.ts` через DI-токены.

### 1.4. Правила между модулями

1. Модуль импортирует другой модуль **только через его `index.ts`**. Импорт `modules/chat/infrastructure/...` из `modules/cases` запрещён.
2. Синхронный вызов — через фасад (`CasesFacade.getCaseForParticipant(...)`). Фасад не отдаёт доменные сущности наружу.
3. Реакции на чужие изменения — **через доменные события** (`@nestjs/event-emitter`). Публикующий модуль не знает о подписчиках.
4. **Циклы запрещены.** Если A нужен B, а B нужен A — одна из связей переводится на событие.
5. Транзакция одного use-case может включать вызовы фасадов других модулей (через общий `TransactionContext`, ADR-001), но запись в чужую таблицу идёт только через фасад владельца.
6. **Исключение для чтения:** `catalog` и статистика `firms` используют read-only запросы (TypedSQL) по нескольким таблицам. Такие запросы лежат в `infrastructure/queries/` модуля-читателя и не изменяют данные.

### 1.5. Разрешённые зависимости между модулями

Стрелка — «импортирует публичный API». Пунктир — «подписан на события».

| Модуль | Синхронно зависит от | Подписан на события из |
|---|---|---|
| `audit` | — | — (его вызывают все) |
| `dictionaries` | `audit` | — |
| `users` | `audit` | `verification (CredentialApproved, CredentialRejected)` |
| `auth` | `users`, `audit` | — |
| `verification` | `users`, `audit` | — |
| `firms` | `users`, `verification`, `audit` | `cases`, `verification (CredentialApproved для конторы)` |
| `templates` | `dictionaries`, `audit` | — |
| `cases` | `templates`, `users`, `firms`, `verification`, `audit` | `users` (`UserAnonymized`) |
| `stages` | `cases`, `audit` | `cases` (`CaseCreated` — копирование этапов) |
| `documents` | `cases`, `audit` | — |
| `chat` | `cases`, `users`, `audit` | `cases` (`ClientLinkAccepted`, `CaseReassigned`, `CaseAssigned`) |
| `reviews` | `cases`, `audit` | `cases` (`CaseCompleted`) |
| `catalog` | — (read model) | `reviews` (`ReviewChanged` — инвалидация кэша) |
| `notifications` | `users` (контакты, настройки) | все модули с событиями |
| `admin` | фасады `users`, `verification`, `templates`, `reviews`, `catalog`, `dictionaries`, `audit` | — |

Пример развязки цикла: при увольнении работника `firms` публикует `MemberRemoved`; `cases` переводит дела в `AWAITING_ASSIGNMENT` и публикует `CaseReassigned`; `chat` замораживает чаты; `users` обезличивает аккаунт. `firms` не импортирует `chat`.

### 1.6. `common/`

Кросс-срезовый код без бизнес-логики: декораторы, guards, interceptors, фильтры, pipes, базовые доменные классы (`common/domain`), `TransactionContext`. `common` **не импортирует** ни один модуль.

---

## Часть 2. Фронтенд (FSD)

### 2.1. Слои

```
app ──► pages ──► widgets ──► features ──► entities ──► shared
```

| Слой | Содержимое | Может импортировать |
|---|---|---|
| `app` | Инициализация, роутер, guards, провайдеры, WS-подключение, глобальные стили | все нижележащие |
| `pages` | Страницы-композиции, привязаны к маршрутам | `widgets`, `features`, `entities`, `shared` |
| `widgets` | Крупные самостоятельные блоки | `features`, `entities`, `shared` |
| `features` | Пользовательские сценарии (действие + UI) | `entities`, `shared` |
| `entities` | Бизнес-сущности: модель, API-запросы, UI-представление | `shared`; другие entities — только через `@x` |
| `shared` | UI-kit, http/ws-клиенты, сгенерированный API, утилиты, i18n, конфиг | только `shared` |

### 2.2. Правила

1. Импорт только вниз по слоям.
2. Слайсы одного слоя **не импортируют друг друга** (`features/upload-document` не знает о `features/review-document`). Общее — опускается в `entities` или `shared`.
3. Исключение для связей сущностей: `entities/case/@x/client.ts` — явный кросс-импорт для `entities/client` (нотация FSD `@x`).
4. Слайс доступен **только через `index.ts`** (публичный API); глубокие импорты запрещены.
5. Сегменты внутри слайса: `ui/`, `model/`, `api/`, `lib/`, `config/`.
6. Видимость по ролям — через `v-can` и guards; страница может быть общей для ролей, различия — в виджетах/фичах.

### 2.3. Начальные слайсы

| Слой | Слайсы |
|---|---|
| `pages` | `auth`, `catalog`, `catalog-profile`, `cases`, `case-workspace`, `chats`, `clients`, `profile`, `firm-cabinet`, `templates`, `admin-verifications`, `admin-templates`, `admin-reviews`, `admin-users`, `admin-dictionaries`, `audit` |
| `widgets` | `case-modal`, `stage-stepper`, `documents-panel`, `chat-window`, `chat-list`, `catalog-card`, `catalog-filters`, `review-list`, `firm-members-table`, `app-layout` |
| `features` | `auth-by-email`, `register-client`, `register-lawyer`, `register-firm`, `activate-stage`, `edit-stage`, `change-case-status`, `create-case`, `link-client`, `upload-document`, `review-document`, `assign-lawyer`, `send-message`, `leave-review`, `submit-template`, `remove-member`, `decide-verification` |
| `entities` | `user`, `client`, `lawyer`, `firm`, `case`, `stage`, `document`, `chat`, `message`, `review`, `template`, `credential`, `practice-area`, `case-type` |
| `shared` | `ui`, `api` (generated + http), `ws`, `lib`, `config`, `i18n` |

---

## Часть 3. Автоматическая проверка (eslint-plugin-boundaries)

Плагин подключается в каркасах (S0-BE-01, S0-FE-01) в flat-config ESLint 9. Синтаксис шаблонов захвата (`${from.module}` / `{{from.module}}`) зависит от мажорной версии плагина — сверить при подключении и зафиксировать версию в `package.json`.

### 3.1. Бэкенд — `backend/eslint.config.mjs` (фрагмент)

```js
import boundaries from 'eslint-plugin-boundaries';

export default [
  {
    files: ['src/**/*.ts'],
    plugins: { boundaries },
    settings: {
      'boundaries/include': ['src/**/*'],
      'boundaries/elements': [
        { type: 'common',         pattern: 'src/common/**' },
        { type: 'database',       pattern: 'src/database/**' },
        { type: 'module-api',     pattern: 'src/modules/*/index.ts',         mode: 'file', capture: ['module'] },
        { type: 'presentation',   pattern: 'src/modules/*/presentation/**',  capture: ['module'] },
        { type: 'application',    pattern: 'src/modules/*/application/**',   capture: ['module'] },
        { type: 'domain',         pattern: 'src/modules/*/domain/**',        capture: ['module'] },
        { type: 'infrastructure', pattern: 'src/modules/*/infrastructure/**', capture: ['module'] },
        { type: 'module-root',    pattern: 'src/modules/*/*.module.ts',      mode: 'file', capture: ['module'] },
      ],
    },
    rules: {
      'boundaries/no-unknown': 'error',
      'boundaries/element-types': ['error', {
        default: 'disallow',
        rules: [
          { from: 'common',         allow: ['common'] },
          { from: 'database',       allow: ['common'] },
          { from: 'domain',         allow: [['domain', { module: '${from.module}' }], 'common'] },
          { from: 'application',    allow: [['domain', { module: '${from.module}' }], ['application', { module: '${from.module}' }], 'module-api', 'common', 'database'] },
          { from: 'presentation',   allow: [['application', { module: '${from.module}' }], ['domain', { module: '${from.module}' }], ['presentation', { module: '${from.module}' }], 'common'] },
          { from: 'infrastructure', allow: [['domain', { module: '${from.module}' }], ['application', { module: '${from.module}' }], ['infrastructure', { module: '${from.module}' }], 'common', 'database'] },
          { from: 'module-root',    allow: [['presentation', { module: '${from.module}' }], ['application', { module: '${from.module}' }], ['infrastructure', { module: '${from.module}' }], 'module-api', 'common', 'database'] },
          { from: 'module-api',     allow: [['application', { module: '${from.module}' }], ['domain', { module: '${from.module}' }], ['module-root', { module: '${from.module}' }]] },
        ],
      }],
    },
  },
  {
    files: ['src/modules/*/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          { group: ['@nestjs/*', '@prisma/*', 'prisma', 'ioredis', 'bullmq', '@aws-sdk/*'], message: 'Domain layer must be framework- and IO-free (ADR-002).' },
        ],
      }],
    },
  },
  {
    files: ['src/modules/*/application/**/*.ts', 'src/modules/*/presentation/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [
          { group: ['@prisma/*', 'prisma'], message: 'Prisma is allowed only in infrastructure (ADR-001).' },
        ],
      }],
    },
  },
];
```

Дополнительно в CI: `madge --circular src/modules` — проверка на циклы между модулями.

### 3.2. Фронтенд — `frontend/eslint.config.mjs` (фрагмент)

```js
import boundaries from 'eslint-plugin-boundaries';

export default [
  {
    files: ['src/**/*.{ts,vue}'],
    plugins: { boundaries },
    settings: {
      'boundaries/include': ['src/**/*'],
      'boundaries/elements': [
        { type: 'app',      pattern: 'src/app/**' },
        { type: 'pages',    pattern: 'src/pages/*/**',    capture: ['slice'] },
        { type: 'widgets',  pattern: 'src/widgets/*/**',  capture: ['slice'] },
        { type: 'features', pattern: 'src/features/*/**', capture: ['slice'] },
        { type: 'entities', pattern: 'src/entities/*/**', capture: ['slice'] },
        { type: 'shared',   pattern: 'src/shared/**' },
      ],
    },
    rules: {
      'boundaries/element-types': ['error', {
        default: 'disallow',
        rules: [
          { from: 'app',      allow: ['pages', 'widgets', 'features', 'entities', 'shared'] },
          { from: 'pages',    allow: [['pages', { slice: '${from.slice}' }], 'widgets', 'features', 'entities', 'shared'] },
          { from: 'widgets',  allow: [['widgets', { slice: '${from.slice}' }], 'features', 'entities', 'shared'] },
          { from: 'features', allow: [['features', { slice: '${from.slice}' }], 'entities', 'shared'] },
          { from: 'entities', allow: [['entities', { slice: '${from.slice}' }], 'entities', 'shared'] }, // кросс-импорт entities — только через @x, см. entry-point
          { from: 'shared',   allow: ['shared'] },
        ],
      }],
      'boundaries/entry-point': ['error', {
        default: 'disallow',
        rules: [
          { target: ['pages', 'widgets', 'features'], allow: 'index.ts' },
          { target: ['entities'], allow: ['index.ts', '@x/*.ts'] },
          { target: ['shared', 'app'], allow: '**' },
        ],
      }],
    },
  },
];
```

Опционально — `steiger` (официальный линтер FSD) в CI как дополнительная проверка структуры слайсов.

---

## Последствия

**Плюсы:** параллельная работа без конфликтов, ранний отлов нарушений в CI, возможность в будущем выделить модуль (например, `chat`) в отдельный сервис без переписывания соседей.

**Минусы:** больше шаблонного кода (фасады, `index.ts`, маппинг DTO); события усложняют отладку — компенсируем `requestId` в обработчиках событий и логированием публикации/обработки.

**Правила изменения ADR:** новый модуль или новая межмодульная зависимость — PR с правкой таблиц 1.1 и 1.5 этого ADR, аппрув TL.
