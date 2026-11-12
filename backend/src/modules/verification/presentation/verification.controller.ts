// path: backend/src/modules/verification/presentation/verification.controller.ts
import { Controller, Post, Get, Body, UseInterceptors, UploadedFile, Req, BadRequestException , UseGuards } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { VerificationService } from '../application/verification.service';
import { UploadCredentialDto } from '../dto/credential.dto';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';


@Controller('me/credentials')
@UseGuards(JwtAuthGuard)
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Post()
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 МБ
  }))
  async upload(
    @Req() req: any,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadCredentialDto
  ) {
    if (!file) throw new BadRequestException('Скан документа обязателен');
    const role = req.user.role;
    return this.verificationService.uploadCredential(req.user.sub, role, file, dto);
  }
}
