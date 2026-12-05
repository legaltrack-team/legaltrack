import { Module } from '@nestjs/common';
import { StagesController } from './presentation/stages.controller';
import { StagesService } from './application/stages.service';

@Module({
  controllers: [StagesController],
  providers: [StagesService],
  exports: [StagesService],
})
export class StagesModule {}
