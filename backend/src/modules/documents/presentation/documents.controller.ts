import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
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
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../common/decorators/roles.decorator';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import {
  DOCUMENT_REVIEWER_ROLES,
  DOCUMENT_ROLES,
} from '../application/document-access.service';
import { DocumentsService } from '../application/documents.service';
import { MAX_DOCUMENT_BYTES } from '../domain/document-format';
import {
  DocumentUploadGuard,
  type DocumentRequest,
} from './document-upload.guard';

class UploadDocumentDto {
  @IsOptional()
  @IsUUID()
  replacesDocumentId?: string;
}

class RejectDocumentDto {
  @IsString()
  @MaxLength(2000)
  comment!: string;
}

@ApiTags('Documents')
@ApiBearerAuth()
@Roles(...DOCUMENT_ROLES, 'ADMIN')
@Controller('cases/:id/documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Post()
  @Roles(...DOCUMENT_ROLES)
  @HttpCode(202)
  @UseGuards(DocumentUploadGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_DOCUMENT_BYTES + 1,
        files: 1,
        fields: 1,
        fieldSize: 128,
        parts: 3,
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
        replacesDocumentId: { type: 'string', format: 'uuid' },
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
    @Body() body: UploadDocumentDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.documents.upload(id, req.user, file, body?.replacesDocumentId);
  }

  @Get()
  @ApiOperation({ summary: 'Получить список документов дела' })
  list(@Param('id', ParseUUIDPipe) id: string, @Req() req: DocumentRequest) {
    return this.documents.list(id, req.user);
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
          enum: [
            'SCANNING',
            'PENDING_REVIEW',
            'ACCEPTED',
            'REJECTED',
            'INFECTED',
          ],
        },
        createdAt: { type: 'string', format: 'date-time' },
        uploadedBy: { type: 'string', format: 'uuid' },
        uploaderRole: { type: 'string' },
        uploaderNameSnapshot: { type: 'string' },
        reviewComment: { type: 'string', nullable: true },
        reviewedBy: { type: 'string', format: 'uuid', nullable: true },
        replacesDocumentId: { type: 'string', format: 'uuid', nullable: true },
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

  @Post(':docId/accept')
  @Roles(...DOCUMENT_REVIEWER_ROLES)
  @HttpCode(200)
  @ApiOperation({ summary: 'Принять документ клиента' })
  accept(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
    @Req() req: DocumentRequest,
  ) {
    return this.documents.review(id, docId, req.user, 'ACCEPTED');
  }

  @Post(':docId/reject')
  @Roles(...DOCUMENT_REVIEWER_ROLES)
  @HttpCode(200)
  @ApiOperation({ summary: 'Отклонить документ клиента' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['comment'],
      properties: { comment: { type: 'string', maxLength: 2000 } },
    },
  })
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
    @Req() req: DocumentRequest,
    @Body() body: RejectDocumentDto,
  ) {
    return this.documents.review(
      id,
      docId,
      req.user,
      'REJECTED',
      body?.comment,
    );
  }

  @Get(':docId/download')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Получить ссылку на скачивание документа на 5 минут',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['url', 'expiresIn'],
      properties: {
        url: { type: 'string', format: 'uri' },
        expiresIn: { type: 'integer', example: 300 },
      },
    },
  })
  download(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
    @Req() req: DocumentRequest,
  ) {
    return this.documents.download(id, docId, req.user);
  }

  @Delete(':docId')
  @Roles(...DOCUMENT_ROLES)
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiOperation({ summary: 'Удалить свой документ' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
    @Req() req: DocumentRequest,
  ) {
    return this.documents.remove(id, docId, req.user);
  }
}
