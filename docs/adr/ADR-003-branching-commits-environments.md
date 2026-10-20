# ADR-003. Ветвление, коммиты, версии и окружения

**Статус:** Предложено · **Дата:** 20.10.2026 · **Автор:** Teamlead · **Связано с:** ТЗ v2.0 §10, §13; ADR-001 (миграции)

## Контекст

Команда из 4 человек (тимлид/дизайнер, бэкенд, фронтенд, QA), двухнедельные спринты, монорепозиторий `legaltrack` на pnpm workspaces с `backend/` и `frontend/`; commitlint, husky и release-please ставятся в корень как dev-зависимости (`pnpm add -Dw`). Нужно, чтобы:
- `main` всегда был рабочим и разворачиваемым;
- история читалась и из неё автоматически собирался changelog;
- QA тестировал на стабильном стенде, а прод обновлялся предсказуемо и откатывался быстро;
- миграции БД (Prisma, без down-миграций) не ломали работающую версию.

## Решение

1. **Trunk-based development** с короткоживущими ветками и squash-merge в `main`.
2. **Conventional Commits** для заголовков PR (= коммитов в `main`) с проверкой в CI и локально.
3. **SemVer** для релизов, версия и changelog — через `release-please`.
4. **Окружения:** local → dev (авто из `main`) → stage (релиз-кандидат) → prod (ручное одобрение).
5. **Защита `main`** через GitHub Ruleset.

---

## 1. Ветвление

| Правило | Значение |
|---|---|
| Основная ветка | `main` — всегда зелёная и разворачиваемая |
| Рабочие ветки | от `main`, живут **≤ 2 рабочих дней** |
| Именование | `<type>/<task-id>-<кратко>`, например `feat/S1-BE-03-audit-service`, `fix/S2-FE-01-catalog-filters` |
| Слияние | только через PR, **squash-merge**; заголовок PR = итоговый коммит |
| Rebase | перед мерджем ветка обновляется от `main` (кнопка «Update branch» или `git rebase`) |
| Долгие ветки | запрещены. Незаконченная функциональность вливается за **feature flag** |
| Релизные ветки | не используются, кроме hotfix при незавершённых изменениях в `main` (см. п. 5) |

**Feature flags.** Простые флаги в конфиге (`FEATURE_CHAT=false`) на env-уровне; при необходимости — таблица флагов позже. Флаг удаляется задачей техдолга в течение спринта после включения на проде.

**Большие задачи** режутся на PR размером до ~400 строк изменений (без сгенерированного кода и миграций): сначала контракт и заглушки, потом реализация, потом UI.

## 2. Коммиты и PR

### 2.1. Формат

```
<type>(<scope>): <описание в повелительном наклонении>

[тело — зачем, а не что]

Refs: #<номер issue>
```

| `type` | Когда |
|---|---|
| `feat` | Новая функциональность |
| `fix` | Исправление ошибки |
| `refactor` | Изменение без смены поведения |
| `perf` | Производительность |
| `test` | Только тесты |
| `docs` | Документация, ADR |
| `build` | Сборка, зависимости, Docker |
| `ci` | CI/CD |
| `chore` | Прочее (конфиги, мелочи) |
| `revert` | Откат коммита |

**`scope`** — модуль бэкенда (`auth`, `cases`, `chat`, …, ADR-002), слой/слайс фронтенда (`fe-catalog`, `fe-shared`), `db`, `infra`, `deps`, `adr`.

**Ломающие изменения** — `feat(cases)!: …` или футер `BREAKING CHANGE: …`. Для публичного API это ещё и повод проверить контрактный тест OpenAPI.

Примеры:
```
feat(audit): add hash chain with advisory lock
fix(fe-catalog): keep filters after page reload
build(deps): bump prisma to 7.10.1
docs(adr): add ADR-003 branching and environments
```

### 2.2. Правила PR

- Заголовок — по Conventional Commits (проверяется в CI).
- В описании — ссылка на issue (`Closes #123`) и чек-лист DoD из шаблона PR.
- Минимум **1 аппрув**, обязательный ревьюер из `CODEOWNERS`.
- Все комментарии ревью должны быть разрешены.
- Миграции БД — отдельным PR или отдельным коммитом с пометкой в описании: тип (expand/contract) и наличие `rollback.sql` (ADR-001 п. 11).

### 2.3. Проверка

**Локально** — husky + commitlint на `commit-msg` (мягкая проверка, чтобы не забыть формат).

`commitlint.config.mjs` (корень репозитория):
```js
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [2, 'always', [
      // backend modules (ADR-002)
      'audit', 'dictionaries', 'users', 'auth', 'verification', 'firms', 'templates',
      'cases', 'stages', 'documents', 'chat', 'reviews', 'catalog', 'notifications', 'admin',
      // frontend
      'fe-app', 'fe-pages', 'fe-widgets', 'fe-features', 'fe-entities', 'fe-shared',
      // cross-cutting
      'common', 'db', 'infra', 'ci', 'deps', 'adr', 'release',
    ]],
    'subject-case': [0],          // разрешаем описание на русском и в любом регистре
    'header-max-length': [2, 'always', 100],
  },
};
```

`.husky/commit-msg`:
```sh
pnpm exec commitlint --edit "$1"
```

**В CI** — проверка заголовка PR (именно он попадает в `main` при squash):

`.github/workflows/pr-title.yml`:
```yaml
name: pr-title
on:
  pull_request:
    types: [opened, edited, synchronize, reopened]
permissions:
  pull-requests: read
jobs:
  conventional-title:
    runs-on: ubuntu-latest
    steps:
      - uses: amannn/action-semantic-pull-request@v5
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        with:
          requireScope: true
```
> Версию action и список scope синхронизировать с `commitlint.config.mjs` при подключении.

## 3. Версионирование и релизы

- **SemVer** `MAJOR.MINOR.PATCH`, единая версия для backend + frontend (релизятся вместе, контракт API общий).
- До публичного запуска — `0.x.y`; MVP-релиз в конце Спринта 6 — `1.0.0`.
- **release-please** (GitHub Action) по коммитам в `main` ведёт PR «chore(release): x.y.z» с обновлённым `CHANGELOG.md`. Мердж этого PR создаёт тег `vX.Y.Z` и GitHub Release.
- Каждый спринт заканчивается минорным релизом (`0.1.0` — Спринт 1, `0.2.0` — Спринт 2, …), между ними — патчи.
- **Docker-образы** публикуются в GHCR с тегами `sha-<short>` (каждый коммит в `main`) и `vX.Y.Z` (релиз). На stage и prod разворачиваются **только образы с тегом версии**, без пересборки.

## 4. Окружения

| Окружение | Назначение | Как туда попадает код | Данные | Доступ |
|---|---|---|---|---|
| **local** | Разработка | `docker compose up` + dev-серверы | Seed | Разработчик |
| **dev** | Интеграция, проверка разработчиками | **Автоматически** после мерджа в `main` (образ `sha-…`) | Seed + тестовые данные, пересоздаются по кнопке | Команда |
| **stage** | Приёмка QA, UAT, демо | **Автоматически** при создании тега `vX.Y.Z` (или `vX.Y.Z-rc.N`) | Обезличенные данные, близкие к проду | Команда, UAT-пользователи |
| **prod** | Пользователи | **Вручную**: тот же образ, что прошёл stage; требуется одобрение в GitHub Environment | Боевые | Ограниченный (TL + дежурный BE) |

Правила:
- Конфигурация — только через env (12-factor); секреты — в GitHub Environments / secret manager, никогда в репозитории.
- В каждом окружении свои БД, бакеты MinIO/S3, SMTP (dev/stage — Mailpit или sandbox), ключи JWT.
- GitHub Environments `stage` и `prod` с защитой: `prod` — обязательное одобрение TL, деплой только с тегов `v*`.
- Хостинг и способ развёртывания (VM + Docker Compose / Kubernetes / PaaS) — отдельный ADR-005 до конца Спринта 1, с учётом требований Закона № 99-З к месту хранения ПДн.

### 4.1. Порядок деплоя

```
1. Сборка (уже готова: образ по тегу)
2. prisma migrate deploy   — отдельный job под ролью migrator, до выката приложения
3. Выкат backend           — rolling, healthcheck /ready
4. Выкат frontend          — статика в CDN/nginx
5. Smoke-тесты             — /health, логин тестовым пользователем, открытие каталога
```

Миграции — только **expand → contract** (ADR-001 п. 11): новая версия приложения работает со старой схемой, старая — с новой. Удаление столбцов/таблиц — не раньше следующего релиза после того, как код перестал их использовать.

### 4.2. Откат

- **Приложение:** повторный деплой предыдущего тега `vX.Y.Z` (образы неизменяемы).
- **БД:** при expand-миграциях откат схемы не нужен; для миграций, изменяющих данные, — проверенный на stage `rollback.sql`.
- Решение об откате принимает TL или дежурный BE; факт фиксируется в `docs/incidents/`.

## 5. Hotfix

1. Ветка `hotfix/<кратко>` от `main`, PR с типом `fix`, ускоренное ревью (1 аппрув).
2. Если в `main` нет неготовых к релизу изменений — обычный мердж → release-please выпускает `PATCH` → stage → prod.
3. Если в `main` есть изменения, которые нельзя выпускать: ветка `release/vX.Y` от последнего тега, cherry-pick фикса, тег `vX.Y.(Z+1)` с неё, затем фикс обязательно в `main`.

## 6. Защита `main`

GitHub → Settings → Rules → Rulesets → New branch ruleset, цель — `main`:

| Настройка | Значение |
|---|---|
| Restrict deletions | ✓ |
| Block force pushes | ✓ |
| Require linear history | ✓ |
| Require a pull request before merging | ✓ |
| — Required approvals | **1** |
| — Dismiss stale approvals on new commits | ✓ |
| — Require review from Code Owners | ✓ |
| — Require conversation resolution | ✓ |
| — Allowed merge methods | **Squash** |
| Require status checks to pass | ✓ (ветка должна быть актуальной) |
| — Обязательные проверки | `pr-title`, `backend / lint`, `backend / typecheck`, `backend / unit`, `backend / e2e`, `backend / build`, `backend / openapi-diff`, `frontend / lint`, `frontend / typecheck`, `frontend / unit`, `frontend / build` |
| Bypass list | пусто (даже админы через PR) |

Имена обязательных проверок появятся после S0-BE-04 и S0-FE-03 — до этого включаются только PR + аппрув + `pr-title`, остальные добавляются по мере появления job'ов.

Настройки репозитория (Settings → General → Pull Requests): разрешить только squash merge, «Default commit message: Pull request title», автоудаление веток после мерджа.

## 7. Ограничения текущего тарифа (GitHub Free, приватный репозиторий)

На тарифе Free для приватного репозитория недоступны: rulesets / защита веток, GitHub Environments и их секреты, обязательные ревьюеры деплоя. До перехода на платный тариф действует компенсирующий режим:

| Что в ADR | Замена на Free |
|---|---|
| Ruleset для `main` (п. 6) | **Договорённость команды**: прямые push в `main` запрещены, мердж только через PR с 1 аппрувом и зелёными проверками. Нарушения разбираются на ретро. CODEOWNERS всё равно автоматически назначает ревьюеров |
| Обязательные проверки | Проверки запускаются на каждый PR; мерджить с красными проверками запрещено договорённостью |
| Environments `dev/stage/prod` | Секреты репозитория с префиксами `DEV_*`, `STAGE_*`, `PROD_*`; деплойные workflow берут только свой префикс |
| Одобрение деплоя в prod | Workflow `deploy-prod` запускается только вручную (`workflow_dispatch`) с указанием тега и первым шагом проверяет, что запустивший входит в список разрешённых (`if: contains(fromJSON(vars.PROD_DEPLOYERS), github.actor)`); иначе job падает |

**Риск:** любой workflow технически может прочитать `PROD_*`-секреты, а защита `main` держится на дисциплине. **Решение:** перейти на **GitHub Pro** (если репозиторий в личном аккаунте) или **GitHub Team** (если в организации) не позднее начала Спринта 5, когда появится stage с данными, близкими к боевым; после перехода включить п. 6 и Environments, `PROD_*`-секреты перенести в environment `prod`. Обязательное одобрение деплоя в prod для приватного репозитория доступно только на Enterprise — ручной запуск с проверкой участника остаётся и после перехода.

Также следить за лимитом минут GitHub Actions для приватных репозиториев на текущем тарифе (Settings → Billing): e2e на testcontainers расходуют минуты быстрее всего; при нехватке — кэширование, запуск e2e только на изменённые модули или self-hosted runner.

## Последствия

**Плюсы:** `main` всегда готов к выкату; линейная читаемая история; автоматический changelog; один и тот же образ проходит stage и prod; быстрый откат.

**Минусы:** нужна дисциплина маленьких PR и feature flags; squash скрывает промежуточные коммиты (компенсируется ссылкой на PR в истории).

## Чек-лист внедрения (S0-TL-03)

- [ ] ADR-003 в `docs/adr/`
- [ ] Squash-only, «Default commit message: Pull request title», автоудаление веток
- [ ] Ruleset для `main` (п. 6) — **после перехода на Pro/Team**; до этого — договорённость из п. 7, озвучена команде
- [ ] `commitlint.config.mjs` + husky `commit-msg`
- [ ] `.github/workflows/pr-title.yml`
- [ ] Environments `dev`, `stage`, `prod` — **после перехода на Pro/Team**; до этого — секреты с префиксами (п. 7)
- [ ] release-please — подключить вместе с CI (S0-BE-04)
- [ ] Задача на ADR-005 (хостинг и деплой) в бэклоге Спринта 1
