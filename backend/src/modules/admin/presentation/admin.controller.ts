// path: backend/src/modules/admin/presentation/admin.controller.ts
import { Controller, Get, Post, Param, Body, Query, Req, UseGuards } from '@nestjs/common';
import { VerificationService } from '../../verification/application/verification.service';
import { ReviewCredentialDto } from '../../verification/dto/credential.dto';
import { Roles } from '../../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';

@Controller('admin/verifications')
@UseGuards(JwtAuthGuard)
@Roles('ADMIN')
export class AdminVerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Get()
  async getVerifications(@Query('status') status?: string, @Query('type') type?: string) {
    return this.verificationService.getAdminVerifications(status, type);
  }

  @Post(':id/approve')
  async approve(@Param('id') id: string, @Req() req: any) {
    return this.verificationService.reviewCredential(id, req.user.sub, { action: 'APPROVED' });
  }

  @Post(':id/reject')
  async reject(@Param('id') id: string, @Body('reason') reason: string, @Req() req: any) {
    return this.verificationService.reviewCredential(id, req.user.sub, { action: 'REJECTED', reason });
  }

  @Post(':id/suspend')
  async suspend(@Param('id') id: string, @Body('reason') reason: string, @Req() req: any) {
    return this.verificationService.reviewCredential(id, req.user.sub, { action: 'SUSPENDED', reason });
  }
}
