# Расхождения backend с ТЗ, найденные при написании S1-QA-02

Ниже — то, что матрица/аудит-тесты проверяют по ТЗ, но `backend` на `develop`
сейчас не выполняет. Файлы backend не менялись (задача QA, правки — за BE).

## 1. Критично: `RolesGuard` не подключён — админ-эндпоинты открыты любой авторизованной роли

- `backend/src/modules/admin/presentation/admin.controller.ts:10-13` —
  `@UseGuards(JwtAuthGuard)` + `@Roles('ADMIN')`.
- `RolesGuard` существует (`backend/src/common/guards/roles.guard.ts`), но нигде
  не зарегистрирован: нет `APP_GUARD` в `backend/src/app.module.ts` и нет
  `@UseGuards(JwtAuthGuard, RolesGuard)` на контроллере.
- Следствие: `GET /api/v1/admin/verifications` и `POST /admin/verifications/:id/*`
  доступны CLIENT / PRIVATE_LAWYER / FIRM. Матрица ожидает **403**, получает 200/404.
- Тесты: `admin.verifications.list.client`, `admin.verifications.approve.client`,
  `tests/idor.spec.ts`.

## 2. Критично: `POST /me/credentials` принимает документы от CLIENT и ADMIN

- `backend/src/modules/verification/application/verification.service.ts:139-160` —
  `validateDocumentTypeByRole` проверяет только PRIVATE_LAWYER / FIRM / FIRM_LAWYER.
- Для CLIENT и ADMIN функция ничего не выбрасывает → загрузка проходит (201),
  хотя по §2.2 заявку подаёт только юрист/контора.
- Тесты: `me.credentials.create.client`, `me.credentials.create.admin`.

## 3. Аудит: `actorId` не заполняется для авторизованных мутаций

- `backend/src/common/interceptors/audit.interceptor.ts:15` — `auditMeta.actorId = req.user.id`.
- JWT payload содержит `sub`, а не `id` (`backend/src/common/guards/jwt-auth.guard.ts:22`).
- Следствие: у действий авторизованного пользователя `actor_id = NULL`,
  `actor_type = USER`. Требование §6 «кто (actorType/actorId)» нарушено.
- Тесты аудита намеренно не фиксируют `actor_id` как обязательный, чтобы не
  маскировать эту проблему: её нужно исправить в BE и затем ужесточить проверку.

## 4. Аудит: канонический JSON не покрывает вложенный diff

- `backend/src/modules/audit/audit.service.ts:59` —
  `JSON.stringify(recordState, Object.keys(recordState).sort())`.
  Массив-replacer применяется ко **всем** объектам, поэтому вложенные ключи
  `after.email` / `after.role` / `after.clientCode` в строку не попадают:
  хэшируется `"after":{}`.
- Цепочка `prev_hash → hash` при этом сходится, но содержимое diff хэшем не
  защищено. Для §6 (`hash = SHA256(prevHash + canonicalJson(record))`) нужен
  стабильный stringify с сортировкой ключей на всех уровнях.
- Тест `hash-цепочка` проверяет только сходимость ссылок; пересчёт хэша
  намеренно не добавлен, пока BE не исправит canonicalJson.

## 5. Критично: подтверждение email принимает любой код

- `backend/src/modules/auth/application/auth.service.ts:154-156` — проверка
  `if (code !== '0000') { // throw ... }` закомментирована.
- Любой код подтверждает email. Тест аудита использует `0000` и не ловит это;
  нужен отдельный негативный тест после исправления BE.

## 6. Нет `GET /audit-logs` (ТЗ §5, §6)

- `GET /audit-logs` заявлен в §5 (юристы/контора — по своим делам, ADMIN — все),
  но контроллера нет.
- Поэтому проверки аудита идут напрямую в PostgreSQL. Когда эндпоинт появится,
  добавьте строки в `src/data/access-matrix.ts` (заготовка в конце файла).

## 7. Нет объектных эндпоинтов для IDOR-404 (S2+)

- На S1 нет `GET /cases/:id`, `GET /cases/:id/documents/:docId` и т.п.
- Сценарии «чужой объект → 404» помечены `test.fixme` в `tests/idor.spec.ts`
  и включаются вместе с S2, иначе они проверяли бы только 404 Nest-роутера.

## 8. CI workflow лежит не там

- `e2e/.github/workflows/e2e-ci.yml` — GitHub читает только `.github/workflows`
  в корне репозитория, поэтому workflow не запускается.
- Содержимое обновлено (Node 22, без установки браузеров); файл нужно перенести
  в корень (правка вне `e2e/` — вне зоны этой задачи).

## 9. Аудит update-мутаций без `before` (неполный diff)

- `backend/src/modules/auth/application/auth.service.ts:160-166` (VERIFY_EMAIL) —
  пишется только `after: { emailVerifiedAt }`.
- `backend/src/modules/verification/application/verification.service.ts:135-140`
  (CREDENTIAL_APPROVED/REJECTED/SUSPENDED) — только `after: { status, reason }`.
- ТЗ §6 требует `before`/`after` (diff). Для UPDATE-операций `before` отсутствует,
  поэтому нельзя доказать, что изменилось именно это поле.
- Audit-тесты сейчас проверяют наличие записи, отсутствие ПДн и `after`; проверку
  непустого `before` нужно добавить после исправления BE.

## 10. Критично: JWT подписывается секретом по умолчанию

- `backend/src/modules/auth/auth.module.ts:8` и
  `backend/src/common/guards/jwt-auth.guard.ts:22` читают `JWT_ACCESS_SECRET`
  с fallback `'super-secret-access-key'`.
- `backend/.env.example` и `backend/src/config/env.validation.ts` требуют
  `JWT_SECRET`, а не `JWT_ACCESS_SECRET`.
- Если в окружении задан только `JWT_SECRET`, токены подписываются публично
  известным дефолтом. Тест подделанного JWT это не поймает (подпись проверяется
  тем же дефолтом); нужен конфиг-тест/ревью BE.

## 11. `requestId = 'unknown'` у ошибок guard'ов (401/403)

- `RequestIdInterceptor` (`backend/src/common/interceptors/request-id.interceptor.ts`)
  выставляет `req.requestId`, но глобальные интерсепторы выполняются **после**
  guard'ов. Для 401/403 из `JwtAuthGuard`/`RolesGuard` `req.requestId` не задан,
  и `ProblemDetailsFilter` отдаёт `requestId: 'unknown'`.
- ТЗ §5 требует `requestId` в каждой ошибке (RFC 7807). RequestId нужно
  проставлять в middleware (до guard'ов) или в фильтре.
- Тест `401 без токена содержит RFC 7807` проверяет только наличие строки,
  чтобы не падать на этой инфраструктурной проблеме.



## 12. `resetTokenForTesting` отдаётся в ответе API

- `backend/src/modules/auth/application/auth.service.ts:390-395` —
  `POST /auth/password/forgot` возвращает `resetTokenForTesting` в JSON.
- В production это позволяет любому, кто знает email, получить токен сброса
  (письмо при этом тоже уходит). Нужно отдавать токен только в
  `NODE_ENV !== 'production'`/тестах или убрать после отладки.
- Auth-тесты используют этот токен для позитивного reset-кейса; после
  исправления BE нужно брать токен из Mailpit/письма.

## 13. Выход из системы не пишется в аудит

- `backend/src/modules/auth/application/auth.service.ts:337-347` — `logout()`
  отзывает refresh-токен, но `audit.record()` не вызывает.
- ТЗ §6 требует логировать «вход/выход и неудачные попытки». Сейчас в
  `audit_log` есть `LOGIN_SUCCESS`/`LOGIN_FAILED`, но нет `LOGOUT`.
- Auth-тест `POST /auth/logout...` проверяет только отзыв refresh; проверку
  записи аудита нужно добавить после исправления BE.
