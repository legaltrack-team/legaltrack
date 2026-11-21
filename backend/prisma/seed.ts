// path: backend/prisma/seed.ts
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

  // Получаем созданные типы дел для привязки к ним шаблонов
  const inheritanceType = await prisma.caseType.findFirstOrThrow({ where: { code: 'INHERITANCE_ACCEPTANCE' } });
  const bankruptcyType = await prisma.caseType.findFirstOrThrow({ where: { code: 'BANKRUPTCY' } });
  const propertyTransferType = await prisma.caseType.findFirstOrThrow({ where: { code: 'PROPERTY_TRANSFER' } });
  const alimonyType = await prisma.caseType.findFirstOrThrow({ where: { code: 'ALIMONY' } });
  const licenseReturnType = await prisma.caseType.findFirstOrThrow({ where: { code: 'DRIVING_LICENSE_RETURN' } });

  // 5 системных шаблонов по docs/legal/legal-decisions.md
  const systemTemplates = [
    {
      title: 'Принятие наследства',
      caseTypeId: inheritanceType.id,
      stages: [
        { order: 1, title: 'Консультация и сбор документов', clientDescription: 'Подготовьте свидетельство о смерти, документы о родстве (свидетельство о рождении или браке), паспорт, сведения об имуществе и завещание, если оно есть.', typicalDurationDays: 7 },
        { order: 2, title: 'Подача заявления нотариусу', clientDescription: 'Подаём заявление о принятии наследства нотариусу по последнему месту жительства наследодателя. Возможно, понадобится ваш визит — сообщим дату и адрес.', typicalDurationDays: 7 },
        { order: 3, title: 'Открытие наследственного дела', clientDescription: 'Нотариус открывает дело и устанавливает круг наследников. От вас пока ничего не нужно.', typicalDurationDays: 14 },
        { order: 4, title: 'Сбор документов на имущество', clientDescription: 'Запрашиваем сведения о недвижимости, счетах, транспорте. Если у вас есть документы на имущество — загрузите их во вкладку «Документы».', typicalDurationDays: 30 },
        { order: 5, title: 'Ожидание срока принятия наследства', clientDescription: 'Закон даёт всем наследникам 6 месяцев со дня открытия наследства. Просто ожидайте — мы сообщим, когда срок истечёт.', typicalDurationDays: 180 },
        { order: 6, title: 'Оценка имущества и госпошлина', clientDescription: 'Проводится оценка имущества и рассчитывается госпошлина. Сообщим сумму и способ оплаты.', typicalDurationDays: 14 },
        { order: 7, title: 'Получение свидетельства о праве на наследство', clientDescription: 'Нотариус выдаёт свидетельство. Нужен ваш визит — сообщим дату и время.', typicalDurationDays: 7 },
        { order: 8, title: 'Регистрация прав на недвижимость', clientDescription: 'Если в наследстве есть недвижимость — регистрируем право собственности. Если недвижимости нет, этап будет пропущен.', typicalDurationDays: 14 },
      ]
    },
    {
      title: 'Банкротство юрлиц и ИП',
      caseTypeId: bankruptcyType.id,
      stages: [
        { order: 1, title: 'Анализ ситуации и документы', clientDescription: 'Соберите сведения о долгах, кредиторах, имуществе и доходах. Юрист оценит, есть ли основания для банкротства.', typicalDurationDays: 14 },
        { order: 2, title: 'Подача заявления в экономический суд', clientDescription: 'Готовим и подаём заявление. Сообщим, если понадобится ваша подпись или оплата госпошлины.', typicalDurationDays: 14 },
        { order: 3, title: 'Принятие заявления к производству', clientDescription: 'Суд проверяет заявление. Ожидайте.', typicalDurationDays: 30 },
        { order: 4, title: 'Защитный период', clientDescription: 'Суд назначает временного управляющего и проверяет финансовое состояние. Пересылайте юристу все письма от суда и управляющего.', typicalDurationDays: 90 },
        { order: 5, title: 'Конкурсное производство', clientDescription: 'Суд открывает процедуру (санация или ликвидационное производство). Кредиторы заявляют требования, формируется их реестр.', typicalDurationDays: 120 },
        { order: 6, title: 'Реализация имущества и расчёты с кредиторами', clientDescription: 'Управляющий продаёт имущество и рассчитывается с кредиторами. Ожидайте.', typicalDurationDays: 120 },
        { order: 7, title: 'Завершение процедуры', clientDescription: 'Суд выносит определение о завершении. Сообщим итог.', typicalDurationDays: 30 },
      ]
    },
    {
      title: 'Передача собственности',
      caseTypeId: propertyTransferType.id,
      stages: [
        { order: 1, title: 'Сбор документов', clientDescription: 'Подготовьте паспорт, документы на недвижимость (свидетельство о регистрации, техпаспорт) и согласие супруга, если имущество совместное.', typicalDurationDays: 7 },
        { order: 2, title: 'Проверка объекта и сторон', clientDescription: 'Проверяем обременения, аресты и права третьих лиц. От вас пока ничего не нужно.', typicalDurationDays: 7 },
        { order: 3, title: 'Подготовка договора', clientDescription: 'Готовим договор (купли-продажи, дарения или мены). Ознакомьтесь с проектом во вкладке «Документы» и напишите замечания в чат.', typicalDurationDays: 7 },
        { order: 4, title: 'Удостоверение договора', clientDescription: 'Договор удостоверяется у нотариуса или регистратора — сообщим, где именно, а также дату и время. Нужен ваш личный визит.', typicalDurationDays: 7 },
        { order: 5, title: 'Государственная регистрация', clientDescription: 'Регистрируем переход права собственности. Ожидайте.', typicalDurationDays: 7 },
        { order: 6, title: 'Получение документов', clientDescription: 'Получаем свидетельство (удостоверение) о госрегистрации.', typicalDurationDays: 3 },
      ]
    },
    {
      title: 'Взыскание алиментов',
      caseTypeId: alimonyType.id,
      stages: [
        { order: 1, title: 'Консультация и документы', clientDescription: 'Подготовьте паспорт, свидетельство о рождении ребёнка, сведения о доходах второго родителя (если известны) и подтверждение расходов на ребёнка.', typicalDurationDays: 7 },
        { order: 2, title: 'Попытка соглашения', clientDescription: 'Предлагаем второй стороне нотариальное соглашение об уплате алиментов. Если договоримся — сразу перейдём к этапу «Передача на исполнение».', typicalDurationDays: 14 },
        { order: 3, title: 'Обращение в суд', clientDescription: 'Если соглашения нет — подаём в суд заявление о судебном приказе или иск.', typicalDurationDays: 7 },
        { order: 4, title: 'Рассмотрение в суде', clientDescription: 'Суд рассматривает дело. Если нужно ваше присутствие — сообщим дату, время и адрес.', typicalDurationDays: 45 },
        { order: 5, title: 'Получение решения и исполнительного документа', clientDescription: 'Получаем судебный приказ или решение суда и исполнительный документ.', typicalDurationDays: 14 },
        { order: 6, title: 'Передача на исполнение', clientDescription: 'Передаём документ работодателю плательщика или в орган принудительного исполнения. Сообщите в чат, если алименты не поступают.', typicalDurationDays: 14 },
      ]
    },
    {
      title: 'Возврат водительского удостоверения',
      caseTypeId: licenseReturnType.id,
      stages: [
        { order: 1, title: 'Проверка постановления и сроков', clientDescription: 'Пришлите постановление о лишении права управления. Проверим срок лишения и порядок возврата.', typicalDurationDays: 7 },
        { order: 2, title: 'Оплата штрафов и задолженностей', clientDescription: 'Удостоверение не вернут при неоплаченных штрафах. Проверим и сообщим, что нужно оплатить.', typicalDurationDays: 14 },
        { order: 3, title: 'Ожидание окончания срока лишения', clientDescription: 'Ожидайте окончания срока. Сообщим заранее, когда можно начинать подготовку.', typicalDurationDays: 180 },
        { order: 4, title: 'Медицинская справка', clientDescription: 'Пройдите медкомиссию для водителей, если она требуется, и загрузите справку.', typicalDurationDays: 14 },
        { order: 5, title: 'Проверка знаний ПДД', clientDescription: 'Сдайте теоретический экзамен в ГАИ. Сообщим, как записаться.', typicalDurationDays: 14 },
        { order: 6, title: 'Возврат удостоверения', clientDescription: 'Получите удостоверение в подразделении ГАИ. Сообщим адрес и что взять с собой.', typicalDurationDays: 7 },
      ]
    }
  ];

  for (const t of systemTemplates) {
    const existing = await prisma.processTemplate.findFirst({
      where: { title: t.title, authorType: 'SYSTEM' }
    });

    if (!existing) {
      await prisma.processTemplate.create({
        data: {
          title: t.title,
          caseTypeId: t.caseTypeId,
          authorType: 'SYSTEM',
          status: 'APPROVED',
          isPublic: true,
          stages: {
            create: t.stages
          }
        }
      });
      console.log(`✅ Создан системный шаблон: ${t.title}`);
    }
  }

  const allAreas = await prisma.practiceArea.findMany({ select: { id: true } });

  if (allAreas.length > 0) {
    const pickRandomAreas = () => {
      const shuffled = [...allAreas].sort(() => Math.random() - 0.5);
      const count = Math.min(shuffled.length, Math.floor(Math.random() * 3) + 1);
      return shuffled.slice(0, count).map((a) => a.id);
    };

    const lawyerProfiles = await prisma.lawyerProfile.findMany({
      select: { userId: true },
    });

    for (const lp of lawyerProfiles) {
      const chosenIds = pickRandomAreas();
      await prisma.lawyerPracticeArea.deleteMany({ where: { lawyerId: lp.userId } });
      await prisma.lawyerPracticeArea.createMany({
        data: chosenIds.map((practiceAreaId) => ({
          lawyerId: lp.userId,
          practiceAreaId,
        })),
        skipDuplicates: true,
      });
    }

    const firms = await prisma.firm.findMany({ select: { id: true } });

    for (const firm of firms) {
      const chosenIds = pickRandomAreas();
      await prisma.firmPracticeArea.deleteMany({ where: { firmId: firm.id } });
      await prisma.firmPracticeArea.createMany({
        data: chosenIds.map((practiceAreaId) => ({
          firmId: firm.id,
          practiceAreaId,
        })),
        skipDuplicates: true,
      });
    }

    console.log(
      `✅ Случайные сферы назначены: юристов — ${lawyerProfiles.length}, контор — ${firms.length}`,
    );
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
