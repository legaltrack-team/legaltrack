# Тест-кейсы S1-QA-02 — Верификация юристов и контор, 2FA и Rate Limit

ТЗ v2.1 §3.2, §3.13.
Автотесты: `tests/verification.spec.ts` (API).

## API

| ID | Кейс | Шаги | Ожидаемый результат | Автотест |
|---|---|---|---|---|
| TC-VER-01 | Загрузка квалификации частным юристом | POST `/me/credentials` с `ADVOCATE_LICENSE` и ЕРЛ (14 цифр) | 201, `status: 'PENDING'` | `verification.spec.ts` → «загрузка квалификации частным юристом» |
| TC-VER-02 | Загрузка с неверным ЕРЛ (не 14 цифр) | POST `/me/credentials` с `registryNumber = '12345'` | 400 (ошибка валидации ЕРЛ) | «валидация ЕРЛ: строго 14 цифр» |
| TC-VER-03 | Загрузка недопустимого типа документа ролью | POST `/me/credentials` клиентом или юристом с неверным типом | 403 / 400 | «недопустимый тип документа по роли» |
| TC-VER-04 | Модерация заявки админом: одобрение | POST `/admin/verifications/:id/approve` | 200, статус `APPROVED`, отправка уведомления | «одобрение заявки админом» |
| TC-VER-05 | Модерация заявки админом: отклон без причины | POST `/admin/verifications/:id/reject` без `reason` | 400 (обязательная причина) | «отклонение без причины -> 400» |
| TC-VER-06 | Модерация заявки админом: отклон с причиной | POST `/admin/verifications/:id/reject` с `reason` | 200, статус `REJECTED`, причина сохранена | «отклонение с причиной -> 200» |
| TC-VER-07 | Приостановка одобренной заявки | POST `/admin/verifications/:id/suspend` с `reason` | 200, статус `SUSPENDED` | «приостановка APPROVED заявки» |
| TC-VER-08 | Неверный переход статуса | POST `/admin/verifications/:id/suspend` для PENDING заявки | 409 Conflict | «неверный переход статуса» |
| TC-VER-09 | Вход администратора: без 2FA | POST `/auth/login` для ADMIN | 200, `requires2FA: true`, выдан `tempToken` без доступа к защищенным эндпоинтам | «логин админа требует 2FA» |
| TC-VER-10 | Вход администратора: неверный TOTP код | POST `/auth/2fa/verify` с кодом `000000` | 401 Unauthorized | «неверный 2FA код -> 401» |
| TC-VER-11 | Защита от перебора (Rate Limit) | Множественные POST `/auth/login` или `/auth/2fa/verify` (> лимита) | 429 Too Many Requests | «rate limit 429 при превышении лимита» |
