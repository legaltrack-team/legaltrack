// path: backend/src/modules/audit/audit.service.ts
import { Injectable } from '@nestjs/common';
import { TransactionContext, PrismaTx } from '../../database/transaction.context';
import { RequestContext } from '../../common/context/request.context';
import * as crypto from 'crypto';

@Injectable()
export class AuditService {
  constructor(
    private readonly transactionContext: TransactionContext,
    private readonly requestContext: RequestContext,
  ) {}

  /**
   * Запись в аудит-лог. Вызывается внутри интерактивной транзакции.
   */
  async record(data: {
    action: string;
    entityType: string;
    entityId?: string;
    caseId?: string;
    before?: Record<string, any>;
    after?: Record<string, any>;
  }, explicitTx?: PrismaTx) {
    // Берём транзакцию из аргументов (если передали явно) или из ALS[cite: 2]
    const tx = explicitTx || this.transactionContext.currentTransaction;
    if (!tx) {
      throw new Error('AuditService.record должен вызываться внутри транзакции');
    }

    // Берём контекст запроса (или дефолт SYSTEM, если это фоновая джоба)
    const meta = this.requestContext.current || {
      actorType: 'SYSTEM',
      requestId: `system-${Date.now()}`,
    };

    // 1. Блокировка текущей транзакции для строгой очередности хэшей
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('audit_chain_key'))`;

    // 2. Получение хэша предыдущей записи
    const lastRecord = await tx.auditLog.findFirst({
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      select: { hash: true },
    });
    const prevHash = lastRecord?.hash || '0'.repeat(64);

    // 3. Очистка ПДн и секретов из diff[cite: 6]
    const beforeClean = this.sanitize(data.before);
    const afterClean = this.sanitize(data.after);

    // 4. Формирование канонического JSON и вычисление нового хэша[cite: 6]
    const recordState = {
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId,
      caseId: data.caseId,
      before: beforeClean,
      after: afterClean,
    };

    // Сортировка ключей гарантирует, что одинаковые объекты дадут одинаковую строку
    const canonicalJson = JSON.stringify(recordState, Object.keys(recordState).sort());
    const hash = crypto.createHash('sha256').update(prevHash + canonicalJson).digest('hex');

    // 5. Сохранение записи
    await tx.auditLog.create({
      data: {
        ...data,
        ...meta,
        before: beforeClean || undefined,
        after: afterClean || undefined,
        prevHash,
        hash,
      },
    });
  }

  /**
   * Рекурсивное удаление ПДн, паролей и содержимого сообщений из payload.
   */
  private sanitize(payload?: Record<string, any>): Record<string, any> | undefined {
    if (!payload) return undefined;

    const sensitiveKeys = new Set([
      'password', 'passwordHash', 'token', 'totpSecret', 'email',
      'phone', 'photoKey', 'text', 'scanKey'
    ]);

    const clean = { ...payload };
    for (const key of Object.keys(clean)) {
      if (sensitiveKeys.has(key)) {
        clean[key] = '[REDACTED]';
      } else if (typeof clean[key] === 'object' && clean[key] !== null) {
        clean[key] = this.sanitize(clean[key]);
      }
    }
    return clean;
  }
}
