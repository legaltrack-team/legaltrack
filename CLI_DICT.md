# Справочник для CLI

## Команды для сервера
```Bash
pnpm install # Установка зависимостей
pnpm run start:dev # Запуск сервера
```

## Команды для Prisma
```bash
npx prisma generate # Создание схемы
npx prisma migrate dev --name (имя) # Запуск миграций
npx prisma db seed # Запуск сидов
```

## Комнады для Docker
```Bash
docker compose up -d # Запуск контейнеров (в фоне)
docker compose down -v # Удаление контейнеров
docker compose down -v --remove-orphans # Удаление контейнеров без остановки
docker compose ps # Просмотр контейнеров
docker compose logs (имя_контейнера) # Просмотр логов контейнера
```

## Команды для тестов
```Bash
pnpm run test:e2e # Запуск e2e тестов
```

## Системные команды
```Bash
sudo systemctl stop postgresql # Остановка баз данных PostgreSQL для освобождения портов
```
