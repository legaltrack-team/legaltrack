// path: backend/src/modules/templates/presentation/templates.controller.ts
import { Controller, Get, Query, Req } from '@nestjs/common';
import { TemplatesService } from '../application/templates.service';
import { Roles } from '../../../common/decorators/roles.decorator';

@Controller('templates')
@Roles('PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER') // Доступно юристам и конторам
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  async getTemplates(
    @Req() req: any,
    @Query('caseTypeId') caseTypeId?: string
  ) {
    return this.templatesService.getAvailableTemplates(req.user.sub, caseTypeId);
  }
}
