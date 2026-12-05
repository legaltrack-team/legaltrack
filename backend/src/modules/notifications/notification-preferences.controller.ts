import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PrismaService } from '../../database/prisma.service';
import { mandatoryCategories, optionalCategories } from './email-templates';

class ChangePreferenceDto {
  @IsBoolean()
  enabled!: boolean;
}

@ApiTags('Notification preferences')
@ApiBearerAuth()
@Roles('CLIENT')
@Controller('me/notification-preferences')
export class NotificationPreferencesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(@Req() req: { user: { sub: string } }) {
    const userId = req.user.sub;
    await this.ensureClient(userId);
    const saved = await this.prisma.notificationPreference.findMany({
      where: { userId },
    });
    return [
      ...mandatoryCategories.map((category) => ({
        category,
        enabled: true,
        mandatory: true,
      })),
      ...optionalCategories.map((category) => ({
        category,
        enabled:
          saved.find((item) => item.category === category)?.enabled ?? true,
        mandatory: false,
      })),
    ];
  }

  @Patch(':category')
  async update(
    @Req() req: { user: { sub: string } },
    @Param('category') category: string,
    @Body() dto: ChangePreferenceDto,
  ) {
    const userId = req.user.sub;
    await this.ensureClient(userId);
    if (mandatoryCategories.some((name) => name === category)) {
      throw new BadRequestException('Обязательное уведомление нельзя изменить');
    }
    if (!optionalCategories.some((name) => name === category)) {
      throw new BadRequestException('Неизвестная категория уведомлений');
    }
    const preference = await this.prisma.notificationPreference.upsert({
      where: { userId_category: { userId, category } },
      create: { userId, category, enabled: dto.enabled },
      update: { enabled: dto.enabled },
    });
    return { category, enabled: preference.enabled, mandatory: false };
  }

  private async ensureClient(id: string) {
    if (
      !(await this.prisma.user.findUnique({
        where: { id, role: 'CLIENT', status: 'ACTIVE' },
        select: { id: true },
      }))
    ) {
      throw new ForbiddenException('Настройки доступны активному клиенту');
    }
  }
}
