// path: backend/src/jobs/audit-partition.job.ts
import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class AuditPartitionJob {
  private readonly logger = new Logger(AuditPartitionJob.name);

  constructor(private readonly prisma: PrismaService) {}

  // Каждый день в 02:00 ночи
  // Ежедневный запуск гарантирует, что даже если сервер лежал 1-го числа, партиция всё равно создастся.
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async ensurePartitions() {
    this.logger.log('Запуск проверки партиций для audit_log...');

    try {
      // Вызываем нашу кастомную функцию, созданную в миграции
      const result = await this.prisma.client.$queryRaw<{ created: number}[]>`
        SELECT audit_ensure_partitions(3) AS created`;

      const createdCount = Number(result[0].created || 0);

      if (createdCount > 0) {
        this.logger.log(`Успешно созданы новые партиции: ${createdCount}`);
      } else {
        this.logger.debug('Новые партиции не требуются, всё актуально!');
      }
    } catch(error) {
      this.logger.error(
        `Ошибка при создании партиций audit_log: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}
