// path: backend/src/jobs/jobs.module.ts
import { Module } from '@nestjs/common';
import { AuditPartitionJob } from './audit-partition.job';

@Module({
  providers: [AuditPartitionJob],
})
export class JobsModule {}
