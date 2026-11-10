import { Module } from '@nestjs/common';
import { DictionariesController } from './presentation/dictionaries.controller';
import { DictionariesService } from './application/dictionaries.service';

@Module({
  controllers: [DictionariesController],
  providers: [DictionariesService],
  exports: [DictionariesService],   // На случай, если другим модулям нужен будет этот сервис
})
export class DictionariesModule {}
