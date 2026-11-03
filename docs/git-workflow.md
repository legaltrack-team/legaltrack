# Как работать с ветками (шпаргалка)

Схема: **ветка задачи → `develop` → проверка → `main`**. Pull request не используем. Подробности и правила — `docs/adr/ADR-003-branching-commits-environments.md`.

Один раз после клонирования репозитория выполнить в папке проекта:
```bash
pnpm install
```
Без этого не включится проверка названий коммитов.

---

## 1. Начать задачу

**Sublime Merge**
1. Слева в списке **Branches** дважды кликнуть по `develop` — переключиться на него.
2. Нажать **Pull** (кнопка со стрелкой вниз справа вверху).
3. Правый клик по `develop` → **Create Branch…** → ввести имя, например `feat/S1-BE-06-registration` → Enter.

**Терминал**
```bash
git checkout develop
git pull
git checkout -b feat/S1-BE-06-registration
```

Имя ветки: `<тип>/<ID задачи>-<кратко>`. Тип — `feat`, `fix`, `docs`, `build`, `ci`, `refactor`, `test`, `chore`.

## 2. Коммитить

**Sublime Merge**
1. Справа в списке изменений нажать **Stage** у нужных файлов (или **Stage All**).
2. В поле сверху написать сообщение, например `feat(auth): add client registration`.
3. Нажать **Commit**.
4. Время от времени нажимать **Push**, чтобы работа была на GitHub. При первом Push Sublime Merge спросит, куда отправить ветку — согласиться с вариантом `origin`.

**Терминал**
```bash
git add .
git commit -m "feat(auth): add client registration"
git push -u origin feat/S1-BE-06-registration   # первый раз
git push                                         # дальше
```

Формат сообщения: `тип(scope): что сделано`. Неправильный коммит не пройдёт — Sublime Merge покажет ошибку commitlint. Частые причины:

| Ошибка | Исправление |
|---|---|
| `type may not be empty` | Нет типа: `add login` → `feat(auth): add login` |
| `scope may not be empty` | Нет scope: `feat: add login` → `feat(auth): add login` |
| `scope must be one of [...]` | Scope не из списка в `commitlint.config.mjs` |

## 3. Перед сдачей — подтянуть свежий develop в свою ветку

Чтобы конфликты решались в твоей ветке, а не в `develop`.

**Sublime Merge**
1. Убедиться, что ты на своей ветке (она выделена слева).
2. Нажать **Fetch**.
3. Правый клик по `origin/develop` (раздел **Remotes**) → **Merge origin/develop into <твоя ветка>**.
4. Если есть конфликты — Sublime Merge покажет файлы; открыть каждый, выбрать нужный вариант, затем **Stage** и **Commit**.
5. Проверить, что проект собирается и тесты проходят.

**Терминал**
```bash
git fetch
git merge origin/develop
```

## 4. Сдать задачу — слить в develop

**Sublime Merge**
1. Дважды кликнуть по `develop` → нажать **Pull**.
2. Правый клик по своей ветке → **Merge <ветка> into develop**. Если Sublime Merge предлагает выбрать способ слияния — выбрать вариант **без fast-forward** (`--no-ff`).
3. Нажать **Push**.
4. Удалить ветку задачи: правый клик по ней → **Delete Branch** (и удалить на GitHub, если Sublime Merge предложит).
5. В GitHub Project перевести задачу в колонку **«На проверке»**.

**Терминал**
```bash
git checkout develop
git pull
git merge --no-ff feat/S1-BE-06-registration
git push
git branch -d feat/S1-BE-06-registration
git push origin --delete feat/S1-BE-06-registration
```

Коммит слияния называется автоматически (`Merge branch '…' into develop`) — так и оставить.

## 5. Слить develop в main (только тимлид)

Когда QA и тимлид проверили `develop`:

**Sublime Merge**
1. Дважды кликнуть по `main` → **Pull**.
2. Правый клик по `develop` → **Merge develop into main** (без fast-forward).
3. Для релиза спринта: правый клик по коммиту слияния → **Create Tag…** → `v0.1.0`.
4. **Push** (и отправить тег: правый клик по тегу → **Push Tag**).

**Терминал**
```bash
git checkout main
git pull
git merge --no-ff develop
git tag v0.1.0          # если это релиз спринта
git push
git push origin v0.1.0
git checkout develop    # вернуться к работе
```

## 6. Если что-то пошло не так

| Ситуация | Что делать |
|---|---|
| Закоммитил в `develop` или `main` напрямую (ещё не отправил) | Терминал: `git branch feat/<имя>` (сохранить работу в новую ветку), затем `git reset --hard origin/develop` — и продолжить в новой ветке. Если не уверен — сначала спросить тимлида |
| Push отклонён (`rejected`, `fetch first`) | Нажать **Pull**, решить конфликты, снова **Push**. **Никогда** не делать force push в `develop` и `main` |
| После слияния задачи сломался `develop` | Сообщить тимлиду; откат: `git revert -m 1 <коммит слияния>` |
| Конфликт непонятен | Не сливать. Написать автору конфликтующего кода или тимлиду |
