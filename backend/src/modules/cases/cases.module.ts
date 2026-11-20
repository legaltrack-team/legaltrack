import { Module } from '@nestjs/common';
import { CasesController } from './presentation/cases.controller';
import { CasesService } from './application/cases.service';
import { DatabaseModule } from '../../database/database.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [DatabaseModule, AuditModule],
  controllers: [CasesController],
  providers: [CasesService],
})
export class CasesModule {}
