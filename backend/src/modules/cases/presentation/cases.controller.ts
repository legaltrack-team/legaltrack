// path: backend/src/modules/cases/presentation/cases.controller.ts
import { Controller, Get, Post, Delete, Body, Param, Req, ParseUUIDPipe, Query } from '@nestjs/common';
import { CasesService } from '../application/cases.service';
import { CreateCaseDto, ChangeCaseStatusDto } from '../dto/case.dto';
import { GetCasesQueryDto } from '../dto/case-query.dto';
import { Roles } from '../../../common/decorators/roles.decorator';

@Controller('cases')
export class CasesController {
  constructor(private readonly casesService: CasesService) {}

  @Get()
  @Roles('CLIENT', 'PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER', 'ADMIN')
  findAll(@Req() req: any, @Query() query: GetCasesQueryDto) {
    return this.casesService.findAll(req.user.sub, req.user.role, query);
  }

  @Get(':id')
  @Roles('CLIENT', 'PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER', 'ADMIN')
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.casesService.findOne(id, req.user.sub, req.user.role);
  }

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
