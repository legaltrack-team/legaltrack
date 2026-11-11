// path: backend/src/modules/auth/presentation/auth.controller.ts
import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from '../application/auth.service';
import { RegisterClientDto, RegisterLawyerDto, RegisterFirmDto } from '../dto/register.dto';
import { Public } from '../../../common/decorators/public.decorator';

@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register/client')
  async registerClient(@Body() dto: RegisterClientDto) {
    return this.authService.registerClient(dto);
  }
  @Post('register/lawyer')
  async registerLawyer(@Body() dto: RegisterLawyerDto) {
    return this.authService.registerLawyer(dto);
  }
  @Post('register/firm')
  async registerFirm(@Body() dto: RegisterFirmDto) {
    return this.authService.registerFirm(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('verify-email')
  async verifyEmail(@Body() dto: { email: string, code: string }) {
    return this.authService.verifyEmail(dto.email, dto.code);
  }
}
