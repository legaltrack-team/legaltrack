// path: backend/src/modules/cases/presentation/cases.controller.ts
import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Req,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { CasesService } from '../application/cases.service';
import { CreateCaseDto, ChangeCaseStatusDto } from '../dto/case.dto';
import { GetCasesQueryDto } from '../dto/case-query.dto';
import { Roles } from '../../../common/decorators/roles.decorator';
import { CaseStatus } from '@prisma/client';

@ApiTags('Cases')
@Controller('cases')
export class CasesController {
  constructor(private readonly casesService: CasesService) {}

  @Get()
  @Roles('CLIENT', 'PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER', 'ADMIN')
  @ApiOperation({
    summary: 'Список дел с фильтрами и поиском',
    description:
      'Возвращает дела с пагинацией. Область видимости зависит от роли: ' +
      'CLIENT — только свои подтверждённые дела; ' +
      'PRIVATE_LAWYER/FIRM_LAWYER — только назначенные; ' +
      'FIRM — все дела конторы; ADMIN — все дела.',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Номер страницы',
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Элементов на странице (макс. 100)',
    example: 20,
  })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'Фильтр по статусу дела',
    enum: CaseStatus,
  })
  @ApiQuery({
    name: 'caseTypeId',
    required: false,
    description: 'Фильтр по типу дела',
  })
  @ApiQuery({
    name: 'clientId',
    required: false,
    description: 'Фильтр по клиенту (для юриста/конторы)',
  })
  @ApiQuery({
    name: 'lawyerId',
    required: false,
    description: 'Фильтр по работнику конторы',
  })
  @ApiQuery({
    name: 'unassigned',
    required: false,
    description: 'Только дела без юриста (для конторы)',
  })
  @ApiQuery({
    name: 'staleOnly',
    required: false,
    description: 'Только дела без обновлений > 14 дней',
  })
  @ApiQuery({
    name: 'q',
    required: false,
    description: 'Поиск по номеру, названию дела или email клиента',
  })
  @ApiQuery({
    name: 'scope',
    required: false,
    description: 'active — активные (по умолчанию), archived — архивные',
    enum: ['active', 'archived'],
  })
  findAll(@Req() req: any, @Query() query: GetCasesQueryDto) {
    return this.casesService.findAll(req.user.sub, req.user.role, query);
  }

  @Get(':id')
  @Roles('CLIENT', 'PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER', 'ADMIN')
  @ApiOperation({ summary: 'Детальная информация по делу' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.casesService.findOne(id, req.user.sub, req.user.role);
  }

  @Post()
  @Roles('PRIVATE_LAWYER', 'FIRM')
  @ApiOperation({ summary: 'Создать новое дело' })
  create(@Req() req: any, @Body() dto: CreateCaseDto) {
    return this.casesService.createCase(req.user.sub, req.user.role, dto);
  }

  @Post(':id/status')
  @Roles('PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER')
  @ApiOperation({ summary: 'Изменить статус дела (state machine)' })
  changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: any,
    @Body() dto: ChangeCaseStatusDto,
  ) {
    return this.casesService.changeStatus(id, req.user.sub, req.user.role, dto);
  }

  @Delete(':id')
  @Roles('PRIVATE_LAWYER', 'FIRM')
  @ApiOperation({ summary: 'Удалить дело в статусе DRAFT (soft delete)' })
  deleteDraft(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.casesService.deleteDraft(id, req.user.sub, req.user.role);
  }
}
