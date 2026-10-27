// path: backend/src/database/transaction.context.ts
import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { Prisma, PrismaClient } from '@prisma/client';

// Тип PrismaTx исключает методы управления соединением и создания транзакций,
// оставляя только методы для работы с моделями (findMany, create и т.д.)
export type PrismaTx = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>;

@Injectable()
export class TransactionContext {
  private readonly als = new AsyncLocalStorage<PrismaTx>();

  // Метод для оборачивания вызова в контекст транзакции
  run<R>(tx: PrismaTx, fn: () => Promise<R>): Promise<R> {
    return this.als.run(tx, fn);
  }

  // Метод для получения текущей транзакции (если мы внутри run)
  get currentTransaction(): PrismaTx | undefined {
    return this.als.getStore();
  }
}
