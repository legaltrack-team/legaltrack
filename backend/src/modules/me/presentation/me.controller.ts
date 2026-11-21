// path: backend/src/modules/catalog/presentation/catalog.controller.ts
import { Controller, Get, Patch, Body, Req } from '@nestjs/common';
import { MeService } from '../application/me.service';
import { UpdateMeDto } from '../dto/update-me.dto';

@Controller('me')
export class MeController {
  constructor(private readonly meService: MeService) {}

  @Get()
  getMe(@Req() req: any) {
    return this.meService.getMe(req.user.sub);
  }

  @Patch()
  updateMe(@Req() req: any, @Body() dto: UpdateMeDto) {
    return this.meService.updateMe(req.user.sub, req.user.role, dto);
  }
}
