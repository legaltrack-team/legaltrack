// path: backend/src/modules/catalog/presentation/catalog.controller.ts
import 'multer';
import {
  Controller,
  Get,
  Patch,
  Body,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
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
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  updateMe(
    @Req() req: any,
    @Body() dto: UpdateMeDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.meService.updateMe(req.user.sub, req.user.role, dto, file);
  }
}
