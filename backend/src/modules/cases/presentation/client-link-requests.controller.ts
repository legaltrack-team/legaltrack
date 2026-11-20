// path: backend/src/modules/cases/presentation/client-link-requests.controller.ts
import { Controller, Get, Post, Body, Param, Req, ParseUUIDPipe } from '@nestjs/common';
import { ClientLinkRequestService } from '../application/client-link-request.service';
import { CreateClientLinkRequestDto } from '../dto/client-link.dto';
import { Roles } from '../../../common/decorators/roles.decorator';

@Controller()
export class ClientLinkRequestsController {
  constructor(private readonly linkRequestService: ClientLinkRequestService) {}

  @Post('cases/:id/client-link')
  @Roles('PRIVATE_LAWYER', 'FIRM')
  createLinkRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: any,
    @Body() dto: CreateClientLinkRequestDto,
  ) {
    return this.linkRequestService.createLinkRequest(id, req.user.sub, req.user.role, dto);
  }

  @Get('me/link-requests')
  @Roles('CLIENT')
  getMyRequests(@Req() req: any) {
    return this.linkRequestService.getMyLinkRequests(req.user.sub, req.user.email);
  }

  @Post('link-requests/:id/accept')
  @Roles('CLIENT')
  accept(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.linkRequestService.acceptLinkRequest(id, req.user.sub);
  }

  @Post('link-requests/:id/decline')
  @Roles('CLIENT')
  decline(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.linkRequestService.declineLinkRequest(id, req.user.sub);
  }
}
