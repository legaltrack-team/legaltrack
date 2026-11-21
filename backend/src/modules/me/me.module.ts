// path: backend/src/modules/me/me.module.ts
import { Module } from '@nestjs/common';
import { MeController } from './presentation/me.controller';
import { MeService } from './application/me.service';
import { DatabaseModule } from '../../database/database.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [DatabaseModule, AuditModule],
  controllers: [MeController],
  providers: [MeService],
  exports: [MeService],
})
export class MeModule {}
