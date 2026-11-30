import { Body, Controller, Delete, HttpCode, Post, Req } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { Equals } from 'class-validator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { SpecialDataConsentService } from '../application/special-data-consent.service';
import type { DocumentRequest } from './document-upload.guard';

class GrantSpecialDataConsentDto {
  @ApiProperty({ type: Boolean, example: true })
  @Equals(true)
  accepted!: boolean;
}

@ApiTags('Consents')
@ApiBearerAuth()
@Roles('CLIENT')
@Controller('me/consents/special-data')
export class SpecialDataConsentController {
  constructor(private readonly consent: SpecialDataConsentService) {}

  @Post()
  @HttpCode(200)
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'type', 'textVersion', 'givenAt'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        type: { type: 'string', enum: ['SPECIAL_DATA'] },
        textVersion: { type: 'string' },
        givenAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiOperation({
    summary:
      'Подтвердить согласие на обработку специальных персональных данных',
  })
  grant(@Req() req: DocumentRequest, @Body() body: GrantSpecialDataConsentDto) {
    return this.consent.grant(
      req.user,
      body?.accepted,
      req.ip,
      req.get('User-Agent'),
    );
  }

  @Delete()
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiOperation({
    summary: 'Отозвать согласие на обработку специальных персональных данных',
  })
  revoke(@Req() req: DocumentRequest) {
    return this.consent.revoke(req.user);
  }
}
