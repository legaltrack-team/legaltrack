import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

/**
 * Проверяет ограничения БД из миграции init (S1-BE-01).
 * Запускается через testcontainers-harness: DATABASE_URL указывает на контейнер
 * и на роль app_role (не migrator, не postgres).
 */
describe('identity schema', () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
    prisma = new PrismaClient({ adapter });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const rnd = (n = 4) => Math.random().toString(36).slice(2, 2 + n).toUpperCase();
  const email = () => `t${Date.now()}${rnd(6).toLowerCase()}@x.by`;
  const clientCode = () => `K-${rnd()}-${rnd()}`;

  const user = (data: Partial<Prisma.UserUncheckedCreateInput> = {}) =>
    prisma.user.create({
      data: { email: email(), role: 'PRIVATE_LAWYER', fullName: 'T', ...data },
    });

  // Если текст ошибки у вас другой, поправьте регулярку ТОЛЬКО здесь.
  const rejectsWith = (p: Promise<unknown>, re: RegExp) => expect(p).rejects.toThrow(re);

  // Положительный контроль: без него все "rejects" могут быть зелёными из-за, например, обрыва соединения.
  it('accepts a valid lawyer and a valid client', async () => {
    await expect(user()).resolves.toMatchObject({ role: 'PRIVATE_LAWYER' });
    await expect(user({ role: 'CLIENT', clientCode: clientCode() })).resolves.toBeDefined();
  });

  it('rejects duplicate email', async () => {
    const e = email();
    await user({ email: e });
    await rejectsWith(user({ email: e }), /unique|users_email_key/i);
  });

  it('rejects upper-case email', () =>
    rejectsWith(user({ email: 'A@x.by' }), /users_email_lowercase|check constraint/i));

  it('rejects CLIENT without clientCode', () =>
    rejectsWith(user({ role: 'CLIENT' }), /users_role_fields|check constraint/i));

  it('rejects clientCode on a lawyer', () =>
    rejectsWith(user({ clientCode: clientCode() }), /users_role_fields|check constraint/i));

  it('rejects UNP with 8 digits', async () => {
    const owner = await user({ role: 'FIRM' });
    await rejectsWith(
      prisma.firm.create({ data: { ownerUserId: owner.id, name: 'F', unp: '12345678' } }),
      /firms_unp_format|check constraint/i,
    );
  });

  it('rejects registryNumber with 13 digits', async () => {
    const u = await user();
    await rejectsWith(
      prisma.credential.create({
        data: {
          ownerType: 'USER',
          ownerId: u.id,
          type: 'ADVOCATE_LICENSE',
          number: '12345/67',
          registryNumber: '1234567890123',
          issuedBy: 'x',
          issuedAt: new Date(),
          scanKey: 'k',
        },
      }),
      /credentials_registry_number_format|check constraint/i,
    );
  });

  it('app_role cannot change the schema', () =>
    rejectsWith(prisma.$executeRawUnsafe('CREATE TABLE x(id int)'), /permission denied/i));
});
