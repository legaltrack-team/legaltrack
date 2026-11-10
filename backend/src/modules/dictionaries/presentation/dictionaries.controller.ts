// path: backend/src/modules/dictionaries/presentation/dictionaries.controller.ts
import { Controller, Get } from '@nestjs/common';
import { DictionariesService } from '../application/dictionaries.service';



// @Public() когда будет настроен глобальный JwtAuthGuard
@Controller('dictionaries')
export class DictionariesController {
  constructor(private readonly dictionariesService: DictionariesService) {}

  @Get('practice-areas')
  async getPracticeAreas() {
    return this.dictionariesService.getActivePraciceAreas();
  }

  @Get('case-types')
  async getCaseTypes() {
    return this.dictionariesService.getActiveCaseTypes();
  }
}
