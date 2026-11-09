// path: backend/src/database/prisma.service.ts
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { ConfigService } from '@nestjs/config';
import { TransactionContext, PrismaTx } from './transaction.context';
import { EnvConfig } from '../config/env.validation';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly pgPool: Pool;
  constructor(
    private readonly transactionContext: TransactionContext,
    private readonly configService: ConfigService<EnvConfig, true>,
  ) {
    // Получаем URL базы данных из валидированного конфига
    const connectionString = configService.get('DATABASE_URL', { infer: true });

    // Создаем пул соединений и адаптер
    const pool = new Pool({ connectionString });
    const adapter = new PrismaPg(pool);

    // Передаем адаптер в PrismaClient
    super({ adapter });

    this.pgPool = pool;
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
    await this.pgPool.end();
  }

  get client(): PrismaTx {
    return this.transactionContext.currentTransaction || this;
  }
}
