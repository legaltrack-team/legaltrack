// path: backend/src/modules/auth/presentation/auth.controller.ts
import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { AuthService } from '../application/auth.service';
import { RegisterClientDto, RegisterLawyerDto, RegisterFirmDto } from '../dto/register.dto';
import { Public } from '../../../common/decorators/public.decorator';
import { LoginDto, RefreshDto } from '../dto/login.dto';
import { ForgotPasswordDto, ResetPasswordDto } from "../dto/password.dto";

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

  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  async refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('logout')
  async logout(@Body() dto: RefreshDto) {
    return this.authService.logout(dto.refreshToken);
  }

  @HttpCode(HttpStatus.OK)
  @Post('password/forgot')
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('password/reset')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('set-password')
  async setPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.setPassword(dto);
  }
}
