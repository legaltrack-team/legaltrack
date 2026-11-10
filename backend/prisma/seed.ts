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

  const practiceAreas = [
    { code: 'CRIMINAL', title: 'Уголовное право' },
    { code: 'CIVIL', title: 'Гражданское право' },
    { code: 'FAMILY', title: 'Семейное право' },
    { code: 'ADMINISTRATIVE', title: 'Административное право' },
    { code: 'LABOR', title: 'Трудовое право' },
    { code: 'HOUSING', title: 'Жилищное право' },
    { code: 'ECONOMIC', title: 'Хозяйственное право' },
    { code: 'INHERITANCE', title: 'Наследственное право' },
  ];

  for (const area of practiceAreas) {
    await prisma.practiceArea.upsert({
      where: { code: area.code },
      update: {},
      create: { code: area.code, title: area.title },
    });
  }
  console.log(`✅ Сферы созданы/обновлены: ${admin.email}`);

  // Получаем ID нужных сфер для связи
  const inheritance = await prisma.practiceArea.findFirstOrThrow({ where: { code: 'INHERITANCE' } });
  const economic = await prisma.practiceArea.findFirstOrThrow({ where: { code: 'ECONOMIC' } });
  const civil = await prisma.practiceArea.findFirstOrThrow({ where: { code: 'CIVIL' } });
  const family = await prisma.practiceArea.findFirstOrThrow({ where: { code: 'FAMILY' } });
  const administrative = await prisma.practiceArea.findFirstOrThrow({ where: { code: 'ADMINISTRATIVE' } });

  // Типы дел 5 шт.
  const caseTypes = [
    { code: 'INHERITANCE_ACCEPTANCE', title: 'Принятие наследства', practiceAreaId: inheritance.id },
    { code: 'BANKRUPTCY', title: 'Банкротство', practiceAreaId: economic.id },
    { code: 'PROPERTY_TRANSFER', title: 'Передача собственности', practiceAreaId: civil.id },
    { code: 'ALIMONY', title: 'Алименты', practiceAreaId: family.id },
    { code: 'DRIVING_LICENSE_RETURN', title: 'Возврат водительского удостоверения', practiceAreaId: administrative.id },
  ];

  for (const cT of caseTypes) {
    await prisma.caseType.upsert({
      where: { code: cT.code },
      update: { practiceAreaId: cT.practiceAreaId },
      create: { code: cT.code, title: cT.title, practiceAreaId: cT.practiceAreaId },
    });
  console.log(`✅ Типы сфер созданы/обновлены: ${admin.email}`);
  }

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
