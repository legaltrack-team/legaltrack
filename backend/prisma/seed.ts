import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

// Настраиваем адаптер для скрипта сидирования
const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Начинаем сидирование базы данных...');

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@legaltrack.local';

  const admin = await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase() },
    update: {},
    create: {
      email: adminEmail.toLowerCase(),
      role: 'ADMIN',
      fullName: 'Администратор',
      emailVerifiedAt: new Date(),
      // TODO(S1-auth): настоящий Argon2id-хеш и TOTP из env; до тех пор войти нельзя
      passwordHash: process.env.ADMIN_PASSWORD_HASH ?? null,
    },
  });

  console.log(`✅ Администратор создан/обновлен: ${admin.email}`);
  console.log('Сидирование успешно завершено.');
}

main()
  .catch((e) => {
    console.error('Ошибка при сидировании:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
