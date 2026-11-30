import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../common/decorators/roles.decorator';
import { DOCUMENT_ROLES } from '../application/document-access.service';
import { DocumentsService } from '../application/documents.service';
import { MAX_DOCUMENT_BYTES } from '../domain/document-format';
import {
  DocumentUploadGuard,
  type DocumentRequest,
} from './document-upload.guard';

@ApiTags('Documents')
@ApiBearerAuth()
@Roles(...DOCUMENT_ROLES)
@Controller('cases/:id/documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Post()
  @HttpCode(202)
  @UseGuards(DocumentUploadGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_DOCUMENT_BYTES + 1,
        files: 1,
        fields: 0,
        parts: 2,
      },
    }),
  )
  @ApiOperation({
    summary: 'Загрузить документ дела для антивирусной проверки',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'PDF, JPG, PNG или DOCX, до 20 МиБ',
        },
      },
    },
  })
  @ApiAcceptedResponse({
    schema: {
      type: 'object',
      required: ['id', 'status'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        status: { type: 'string', enum: ['SCANNING'] },
      },
    },
  })
  upload(
    @Param('id') id: string,
    @Req() req: DocumentRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.documents.upload(id, req.user, file);
  }

  @Get(':docId')
  @ApiOperation({ summary: 'Получить метаданные и статус документа' })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['id', 'caseId', 'name', 'mime', 'size', 'status', 'createdAt'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        caseId: { type: 'string', format: 'uuid' },
        name: { type: 'string' },
        mime: { type: 'string' },
        size: { type: 'integer', description: 'Размер в байтах' },
        status: {
          type: 'string',
          enum: ['SCANNING', 'PENDING_REVIEW', 'ACCEPTED', 'INFECTED'],
        },
        createdAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
    @Req() req: DocumentRequest,
  ) {
    return this.documents.findOne(id, docId, req.user);
  }
}
