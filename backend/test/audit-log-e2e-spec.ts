import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

/**
 * S1-BE-02: audit_log неизменяем для app_role и партиционирован по месяцам.
 * Запускается через harness (testcontainers): DATABASE_URL -> app_role.
 * ВАЖНО: записи аудита нельзя удалить, поэтому тест нельзя запускать на dev-БД.
 */
describe('audit_log', () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
    prisma = new PrismaClient({ adapter });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  // ---- helpers ----------------------------------------------------------

  const entry = (data: Partial<Prisma.AuditLogUncheckedCreateInput> = {}) =>
    prisma.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        action: 'test.created',
        entityType: 'test',
        requestId: 'req-test',
        prevHash: '0'.repeat(64),
        hash: 'a'.repeat(64),
        ...data,
      },
    });

  const rejectsWith = (p: Promise<unknown>, re: RegExp) => expect(p).rejects.toThrow(re);

  /** Имя партиции для месяца (UTC) со сдвигом offset от текущего: audit_log_2026_11 */
  const partitionName = (offset: number) => {
    const now = new Date();
    const t = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
    return `audit_log_${t.getUTCFullYear()}_${String(t.getUTCMonth() + 1).padStart(2, '0')}`;
  };

  /** Партиции берём из каталога БД; ::text, чтобы тип name не мешал драйверу */
  const partitions = async () => {
    const rows = await prisma.$queryRaw<{ relname: string }[]>`
      SELECT c.relname::text AS relname
      FROM pg_inherits i JOIN pg_class c ON c.oid = i.inhrelid
      WHERE i.inhparent = 'audit_log'::regclass
      ORDER BY c.relname`;
    return rows.map((r) => r.relname);
  };

  const ensure = async (monthsAhead: number) => {
    const rows = await prisma.$queryRaw<{ created: number }[]>`
      SELECT audit_ensure_partitions(${monthsAhead}::int) AS created`;
    return Number(rows[0].created);
  };

  // ---- запись разрешена (положительный контроль) -----------------------

  it('allows INSERT and SELECT for app_role', async () => {
    const row = await entry();
    const found = await prisma.auditLog.findFirst({ where: { id: row.id } });
    expect(found?.action).toBe('test.created');
  });

  // ---- запрет изменений -------------------------------------------------

  it('forbids UPDATE (row stays unchanged)', async () => {
    const row = await entry({ action: 'test.original' });
    await rejectsWith(
      prisma.auditLog.updateMany({ where: { id: row.id }, data: { action: 'hacked' } }),
      /permission denied/i,
    );
    const after = await prisma.auditLog.findFirst({ where: { id: row.id } });
    expect(after?.action).toBe('test.original');
  });

  it('forbids DELETE (row is still there)', async () => {
    const row = await entry();
    await rejectsWith(prisma.auditLog.deleteMany({ where: { id: row.id } }), /permission denied/i);
    expect(await prisma.auditLog.findFirst({ where: { id: row.id } })).not.toBeNull();
  });

  it('forbids TRUNCATE', () =>
    rejectsWith(prisma.$executeRawUnsafe('TRUNCATE audit_log'), /permission denied/i));

  // ---- партиции ---------------------------------------------------------

  it('has partitions for the current month and 3 months ahead', async () => {
    const names = await partitions();
    for (const offset of [0, 1, 2, 3]) {
      expect(names).toContain(partitionName(offset));
    }
  });

  it('forbids UPDATE/DELETE directly on every partition', async () => {
    const names = await partitions();
    expect(names.length).toBeGreaterThanOrEqual(4);
    for (const name of names) {
      // name берётся из каталога БД, а не от пользователя
      await rejectsWith(prisma.$executeRawUnsafe(`UPDATE "${name}" SET action = 'hacked'`), /permission denied/i);
      await rejectsWith(prisma.$executeRawUnsafe(`DELETE FROM "${name}"`), /permission denied/i);
    }
  });

  it('forbids creating a partition directly (no CREATE on schema)', () =>
    rejectsWith(
      prisma.$executeRawUnsafe(
        `CREATE TABLE audit_log_2099_01 PARTITION OF audit_log
         FOR VALUES FROM ('2099-01-01 00:00:00+00') TO ('2099-02-01 00:00:00+00')`,
      ),
      /permission denied/i,
    ));

  // ---- функция создания партиций (то, что будет вызывать джоба) --------

  it('audit_ensure_partitions(3) is idempotent', async () => {
    expect(await ensure(3)).toBe(0);
  });

  it('audit_ensure_partitions(4) creates one more partition and locks it down', async () => {
    expect(await ensure(4)).toBe(1);
    const name = partitionName(4);
    expect(await partitions()).toContain(name);
    // Партицию создала функция (SECURITY DEFINER), и она же сняла права:
    await rejectsWith(prisma.$executeRawUnsafe(`UPDATE "${name}" SET action = 'x'`), /permission denied/i);
    await rejectsWith(prisma.$executeRawUnsafe(`DELETE FROM "${name}"`), /permission denied/i);
  });

  it('rejects a row whose month has no partition', () =>
    rejectsWith(entry({ occurredAt: new Date('2099-01-01T00:00:00Z') }), /no partition|partition/i));
});
