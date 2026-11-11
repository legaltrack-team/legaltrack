// path: backend/src/modules/auth/presentation/auth.controller.ts
import { Controller, Post, Body, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';
import { AuthService } from '../application/auth.service';
import { RegisterClientDto, RegisterLawyerDto, RegisterFirmDto } from '../dto/register.dto';
import { Public } from '../../../common/decorators/public.decorator';
import { LoginDto, RefreshDto } from '../dto/login.dto';
import { ForgotPasswordDto, ResetPasswordDto } from "../dto/password.dto";
import { Setup2FaDto, Verify2FaDto } from '../dto/totp.dto';

@Public()
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register/client')
  async registerClient(@Body() dto: RegisterClientDto) {
    return this.authService.registerClient(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register/lawyer')
  async registerLawyer(@Body() dto: RegisterLawyerDto) {
    return this.authService.registerLawyer(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register/firm')
  async registerFirm(@Body() dto: RegisterFirmDto) {
    return this.authService.registerFirm(dto);
  }

  @HttpCode(HttpStatus.OK)
  @Post('verify-email')
  async verifyEmail(@Body() dto: { email: string, code: string }) {
    return this.authService.verifyEmail(dto.email, dto.code);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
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

  @Throttle({ default: { limit: 3, ttl: 60000 } })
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

  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('2fa/setup')
  async setup2FA(@Body() dto: Setup2FaDto) {
    return this.authService.setup2FA(dto.tempToken);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @Post('2fa/verify')
  async verify2FA(@Body() dto: Verify2FaDto) {
    return this.authService.verify2FA(dto.tempToken, dto.code);
  }
}
