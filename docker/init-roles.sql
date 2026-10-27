-- Создаем роль для миграций (владелец базы)
CREATE ROLE migrator WITH LOGIN PASSWORD 'migrator_password' SUPERUSER;

-- Создаем роль для приложения
CREATE ROLE app_role WITH LOGIN PASSWORD 'app_password';

-- Даем базовые права роли приложения (ограничения на аудит добавятся позже в миграциях)
GRANT CONNECT ON DATABASE legaltrack TO app_role;
GRANT USAGE, CREATE ON SCHEMA public TO app_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_role;
