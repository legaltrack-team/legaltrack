// path: backend/src/modules/me/me.module.ts
import { Module } from '@nestjs/common';
import { MeController } from './presentation/me.controller';
import { MeService } from './application/me.service';

@Module({
  controllers: [MeController],
  providers: [MeService],
  exports: [MeService],
})
export class MeModule {}
