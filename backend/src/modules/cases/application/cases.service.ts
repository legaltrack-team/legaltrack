// path: backend/src/modules/cases/application/cases.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { TemplatesService } from '../../templates/application/templates.service';


@Injectable()
export class CasesService {
  constructor(
    private prisma: PrismaService,
    private templatesService: TemplatesService
  ) {}

  async createCase(type: string, template: string, name: string) {

  }
}
