// path: backend/src/modules/firms/presentation/firms.controller.ts
import 'multer';
import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Req,
  UploadedFiles,
  UploadedFile,
  UseInterceptors,
  ForbiddenException,
} from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { FirmsService } from '../application/firms.service';
import type { MemberFiles } from '../application/member-files.type.ts';
import { CreateFirmMemberDto } from '../dto/create-firm-member.dto';
import { UpdateFirmMemberDto } from '../dto/update-firm-member.dto';

@Controller('firm/members')
export class FirmsController {
  constructor(private readonly firmsService: FirmsService) {}

  private ensureFirmRole(req: any) {
    if (req.user?.role !== 'FIRM') {
      throw new ForbiddenException('Доступно только для аккаунта конторы (FIRM)');
    }
  }

  @Post()
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'photo', maxCount: 1 },
        { name: 'credentialScan', maxCount: 1 },
      ],
      {
        limits: { fileSize: 10 * 1024 * 1024 },
      },
    ),
  )
  createMember(
    @Req() req: any,
    @Body() dto: CreateFirmMemberDto,
    @UploadedFiles() files?: MemberFiles,
  ) {
    this.ensureFirmRole(req);
    return this.firmsService.createMember(req.user.sub, dto, files);
  }

  @Get()
  listMembers(@Req() req: any) {
    this.ensureFirmRole(req);
    return this.firmsService.listMembers(req.user.sub);
  }

  @Get(':id')
  getMember(@Req() req: any, @Param('id') id: string) {
    this.ensureFirmRole(req);
    return this.firmsService.getMemberById(req.user.sub, id);
  }

  @Patch(':id')
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  updateMember(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateFirmMemberDto,
    @UploadedFile() photo?: Express.Multer.File,
  ) {
    this.ensureFirmRole(req);
    return this.firmsService.updateMember(req.user.sub, id, dto, req.body, photo);
  }
}
