// path: backend/src/modules/clients/presentation/clients.controller.ts
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { ClientsService } from '../application/clients.service';
import { ListClientsQueryDto } from '../dto/list-clients-query.dto';

@Controller('clients')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get()
  @Roles(UserRole.PRIVATE_LAWYER, UserRole.FIRM_LAWYER)
  async getClients(
    @CurrentUser() user: { id: string; role: UserRole },
    @Query() query: ListClientsQueryDto,
  ) {
    return this.clientsService.listLawyerClients(user.id, user.role, query);
  }
}
