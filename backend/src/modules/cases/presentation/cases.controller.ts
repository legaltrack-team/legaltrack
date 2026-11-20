// path: backend/src/modules/cases/presentation/cases.controller.ts
import { Controller, Post, Delete, Body, Param, Req, ParseUUIDPipe } from '@nestjs/common';
import { CasesService } from '../application/cases.service';
import { CreateCaseDto, ChangeCaseStatusDto } from '../dto/case.dto';
import { Roles } from '../../../common/decorators/roles.decorator';

@Controller('cases')
export class CasesController {
  constructor(private readonly casesService: CasesService) {}

  @Post()
  @Roles('PRIVATE_LAWYER', 'FIRM')
  create(@Req() req: any, @Body() dto: CreateCaseDto) {
    return this.casesService.createCase(req.user.sub, req.user.role, dto);
  }

  @Post(':id/status')
  @Roles('PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER')
  changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: any,
    @Body() dto: ChangeCaseStatusDto,
  ) {
    return this.casesService.changeStatus(id, req.user.sub, req.user.role, dto);
  }

  @Delete(':id')
  @Roles('PRIVATE_LAWYER', 'FIRM')
  deleteDraft(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.casesService.deleteDraft(id, req.user.sub, req.user.role);
  }
}
