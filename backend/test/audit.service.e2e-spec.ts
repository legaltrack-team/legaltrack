// path: backend/test/audit.service.e2e-spec.ts
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../src/modules/audit/audit.service';
import { PrismaService } from '../src/database/prisma.service';
import { TransactionContext } from '../src/database/transaction.context';
import { RequestContext } from '../src/common/context/request.context';
import { TestingModule } from '@nestjs/testing';

describe('AuditService', () => {
  let module: TestingModule;
  let auditService: AuditService;
  let prisma: PrismaService;
  let transactionContext: TransactionContext;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      providers: [
        AuditService,
        PrismaService,
        TransactionContext,
        RequestContext,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => {
              if (key === 'DATABASE_URL') return process.env.DATABASE_URL;
              return null;
            },
          },
        },
      ],
    }).compile();

    auditService = module.get(AuditService);
    prisma = module.get(PrismaService);
    transactionContext = module.get(TransactionContext);
  });

  const dummyData = { action: 'TEST', entityType: 'TEST_ENTITY' };

  it('должен гарантировать целостность цепочки при параллельных транзакциях', async () => {
    // Запускаем 3 параллельные транзакции. Блокировка pg_advisory_xact_lock
    // выстроит их в строгую очередь, исключив конфликт хэшей.
    await Promise.all([
      prisma.$transaction(tx => transactionContext.run(tx, () => auditService.record(dummyData))),
      prisma.$transaction(tx => transactionContext.run(tx, () => auditService.record(dummyData))),
      prisma.$transaction(tx => transactionContext.run(tx, () => auditService.record(dummyData))),
    ]);

    const logs = await prisma.auditLog.findMany({
      orderBy: { occurredAt: 'desc' },
      take: 3,
    });

    expect(logs[0].prevHash).toBe(logs[1].hash);
    expect(logs[1].prevHash).toBe(logs[2].hash);
  });

  it('не должен оставлять записей при откате транзакции', async () => {
    const countBefore = await prisma.auditLog.count();

    try {
      await prisma.$transaction(async (tx) => {
        await transactionContext.run(tx, () => auditService.record(dummyData));
        throw new Error('Искусственный откат транзакции');
      });
    } catch (e) {
      // Игнорируем ожидаемую ошибку отката
    }

    const countAfter = await prisma.auditLog.count();
    expect(countAfter).toBe(countBefore);
  });

  afterAll(async () => {
    // Корректное завершение всех сервисов NestJS
    if (module) {
      await module.close();
    }
  });
});
