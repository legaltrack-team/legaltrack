// path: backend/src/modules/stages/presentation/stages.controller.ts
import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Param,
  Body,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { StagesService } from '../application/stages.service';
import {
  CreateCaseStageDto,
  UpdateCaseStageDto,
  ReorderCaseStagesDto,
} from '../dto/stage.dto';
import { Roles } from '../../../common/decorators/roles.decorator';

@Controller('cases/:id/stages')
export class StagesController {
  constructor(private readonly stagesService: StagesService) {}

  @Get()
  @Roles('CLIENT', 'PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER', 'ADMIN')
  findAll(@Param('id', ParseUUIDPipe) caseId: string, @Req() req: any) {
    return this.stagesService.findAllByCase(caseId, req.user.sub, req.user.role);
  }

  @Post()
  @Roles('PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER')
  create(
    @Param('id', ParseUUIDPipe) caseId: string,
    @Req() req: any,
    @Body() dto: CreateCaseStageDto,
  ) {
    return this.stagesService.createStage(caseId, req.user.sub, req.user.role, dto);
  }

  @Put('order')
  @Roles('PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER')
  reorder(
    @Param('id', ParseUUIDPipe) caseId: string,
    @Req() req: any,
    @Body() dto: ReorderCaseStagesDto,
  ) {
    return this.stagesService.reorderStages(caseId, req.user.sub, req.user.role, dto);
  }

  @Patch(':stageId')
  @Roles('PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER')
  update(
    @Param('id', ParseUUIDPipe) caseId: string,
    @Param('stageId', ParseUUIDPipe) stageId: string,
    @Req() req: any,
    @Body() dto: UpdateCaseStageDto,
  ) {
    return this.stagesService.updateStage(
      caseId,
      stageId,
      req.user.sub,
      req.user.role,
      dto,
    );
  }

  @Delete(':stageId')
  @Roles('PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER')
  remove(
    @Param('id', ParseUUIDPipe) caseId: string,
    @Param('stageId', ParseUUIDPipe) stageId: string,
    @Req() req: any,
  ) {
    return this.stagesService.deleteStage(caseId, stageId, req.user.sub, req.user.role);
  }

  @Post(':stageId/activate')
  @Roles('PRIVATE_LAWYER', 'FIRM', 'FIRM_LAWYER')
  activate(
    @Param('id', ParseUUIDPipe) caseId: string,
    @Param('stageId', ParseUUIDPipe) stageId: string,
    @Req() req: any,
  ) {
    return this.stagesService.activateStage(caseId, stageId, req.user.sub, req.user.role);
  }
}
