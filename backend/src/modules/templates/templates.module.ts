import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { TemplatesService } from './application/templates.service';
import { TemplatesController } from './presentation/templates.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [TemplatesController],
  providers: [TemplatesService],
  exports: [TemplatesService],

})
export class TemplatesModule {}
