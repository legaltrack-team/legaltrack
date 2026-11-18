import { Module, Global } from '@nestjs/common';
import { AuditService } from './audit.service';

@Global() // Делает модуль доступным во всем приложении без необходимости импорта
@Module({
  providers: [AuditService],
  exports: [AuditService], // Экспортируем сервис, чтобы другие модули могли его использовать
})
export class AuditModule {}
