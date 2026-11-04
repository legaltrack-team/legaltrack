-- Создаем роль для миграций (владелец базы)
CREATE ROLE migrator WITH LOGIN PASSWORD 'migrator_password' SUPERUSER;

-- Создаем роль для приложения
CREATE ROLE app_role WITH LOGIN PASSWORD 'app_password';

-- Даем базовые права роли приложения
GRANT CONNECT ON DATABASE legaltrack TO app_role;
GRANT USAGE, CREATE ON SCHEMA public TO app_role;

-- Выдаем права на уже существующие таблицы и последовательности
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_role;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO app_role;

-- КРИТИЧЕСКОЕ ИСПРАВЛЕНИЕ: Автоматические права на будущие таблицы, которые создаст migrator
ALTER DEFAULT PRIVILEGES FOR ROLE migrator IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_role;
ALTER DEFAULT PRIVILEGES FOR ROLE migrator IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO app_role;
