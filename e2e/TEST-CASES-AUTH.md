# Тест-кейсы S1-QA-01 — регистрация, вход, токены, сброс пароля, согласие

Issue: [#46](https://github.com/legaltrack-team/legaltrack/issues/46) · ТЗ v2.1 §3.1, §12.
Автотесты: `tests/auth.spec.ts` (API), `tests/ui/auth-registration.spec.ts` (UI).

## API

| ID | Кейс | Шаги | Ожидаемый результат | Автотест |
|---|---|---|---|---|
| TC-AUTH-01 | Регистрация клиента | POST `/auth/register/client` с consent=true, version=1.0 | 201, `id`, `email`, `clientCode`; нет `passwordHash`/токенов | `auth.spec.ts` → «позитивный кейс» |
| TC-AUTH-02 | Регистрация без согласия | POST без `consent` | 400 RFC 7807, User/UserConsent не созданы | «без согласия → 400», «не создаёт User» |
| TC-AUTH-03 | Невалидный email | POST с `email` без `@` | 400 RFC 7807 | «с невалидным email» |
| TC-AUTH-04 | Дубликат клиента | POST с email уже зарегистрированного клиента | 409 RFC 7807 | «с существующим email → 409» |
| TC-AUTH-05 | Юрист без согласия | POST `/auth/register/lawyer` без consent | 400 | «юрист без согласия» |
| TC-AUTH-06 | Короткий пароль | POST lawyer, password=5 символов | 400 | «с коротким паролем» |
| TC-AUTH-07 | Дубликат юриста | POST lawyer с email из globalSetup | 409 | «юрист с существующим email» |
| TC-AUTH-08 | Неверная версия согласия | POST firm, consentVersion=2.0 | 400 | «consentVersion 2.0» |
| TC-AUTH-09 | Дубликат конторы | POST firm с email из globalSetup | 409 | «контора с существующим email» |
| TC-AUTH-10 | UserConsent | Регистрация клиента, затем SELECT `user_consents` | 1 запись: REGISTRATION, version=1.0, IP≠unknown, User-Agent, given_at | «UserConsent: запись…» |
| TC-AUTH-11 | Нет мусорных данных | После 400 без согласия проверить `users`/`user_consents` | Записей нет | «Регистрация без согласия не создаёт…» |
| TC-AUTH-12 | Формат clientCode | Проверить коды из ответов | `K-XXXX-XXXX`, только `A-HJ-KM-NP-Z2-9` | «формат K-XXXX-XXXX» |
| TC-AUTH-13 | Уникальность clientCode | SELECT по всем CLIENT | `COUNT(*) = COUNT(DISTINCT client_code)`, нет нарушений формата | «уникальность и формат по таблице» |
| TC-AUTH-14 | Неверный код email | POST `/auth/verify-email` с code=9999 | 400 (сейчас backend принимает любой код — баг) | «с неверным кодом → 400» |
| TC-AUTH-15 | Подтверждение email | 0000 → повтор → неизвестный email | 200; 409; 400 | «успех, повтор 409…» |
| TC-AUTH-16 | Неверный пароль | POST `/auth/login` | 401 RFC 7807 | «с неверным паролем → 401» |
| TC-AUTH-17 | Refresh reuse | login/refresh(R0)→R1; refresh(R0); refresh(R1) | 200; повтор 401; R1 тоже 401 (семейство отозвано) | «refresh reuse detection» |
| TC-AUTH-18 | Logout | logout(R); refresh(R); logout(R) повторно | 200; 401; 200 (идемпотентно) | «logout отзывает refresh» |
| TC-AUTH-19 | Forgot | existing email; неизвестный email | 200 + reset-токен; 200 без раскрытия | «forgot: существующий и неизвестный» |
| TC-AUTH-20 | Reset | reset(token, new); login old; login new; reset(token) повторно | 200; 401; 200; 400 | «reset: новый пароль работает…» |
| TC-AUTH-21 | Set-password | POST с невалидным токеном | 400 | «set-password с невалидным токеном» |
| TC-AUTH-22 | 2FA админа | setup(temp) → verify(000000) → verify(TOTP) | 200/409; 401; 200 + токены | «2fa: setup, неверный код, верный TOTP» |

## UI

| ID | Кейс | Ожидаемый результат | Автотест |
|---|---|---|---|
| TC-AUTH-23 | Чекбокс согласия | Submit disabled без галочки, enabled с галочкой, снова disabled после снятия | `ui/auth-registration.spec.ts` |
| TC-AUTH-24 | Ссылки `/terms` и `/privacy` | В футере есть обе ссылки; ведут на страницы с заголовками; в тексте согласия есть `/privacy` | «ссылки на /terms и /privacy» |
| TC-AUTH-25 | Ошибки полей (клиент) | Пустая форма → alert + ошибки у ФИО/email/пароля (`aria-invalid`) | «пустая форма показывает ошибки» |
| TC-AUTH-26 | Валидация email | `bad-email` → ошибка только у email; валидные данные → экран «Данные заполнены» | «некорректный email…» |
| TC-AUTH-27 | Модалка согласия | Кнопка «полном тексте согласия» открывает диалог | «открывается полный текст согласия» |
| TC-AUTH-28 | Юрист/контора | Блокировка submit, ошибки сфер/документа/УНП | «юрист: согласие…», «контора: … УНП» |
| TC-AUTH-29 | 360px | Чекбокс и ссылки доступны | «чекбокс согласия и ссылки доступны на 360px» |

## CI

`e2e/.github/workflows/e2e-ci.yml`: job `api` (typecheck + list всегда, полный прогон при
`E2E_BASE_URL`) и job `ui` (frontend `npm ci`, Chromium, `npm run test:ui`).

> Workflow лежит внутри `e2e/` и не запускается GitHub, пока файл не перенесён
> в `.github/workflows` в корне репозитория. Это ограничение задачи (правки вне `e2e/`).

## Известные дефекты backend

- TC-AUTH-14: любой код подтверждает email (`KNOWN-BACKEND-GAPS.md`, п.5).
- TC-AUTH-19: `resetTokenForTesting` отдаётся в ответе (п.12).
- TC-AUTH-18: logout не пишется в аудит (п.13).
- TC-AUTH-22: если 2FA уже настроена и нет `E2E_ADMIN_TOTP_SECRET`/БД — кейс skip.
