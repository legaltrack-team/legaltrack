import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Request } from 'express';
import type { DocumentActor } from '../application/document-access.service';
import { DocumentsService } from '../application/documents.service';

export type DocumentRequest = Request<{ id: string }> & { user: DocumentActor };

@Injectable()
export class DocumentUploadGuard implements CanActivate {
  constructor(private readonly documents: DocumentsService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<DocumentRequest>();
    if (!isUUID(request.params.id))
      throw new BadRequestException('Некорректный идентификатор дела');
    await this.documents.preflight(request.params.id, request.user);
    return true;
  }
}
