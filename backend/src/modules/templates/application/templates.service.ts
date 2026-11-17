// path: backend/src/modules/templates/application/templates.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';

@Injectable()
export class TemplatesService {
  constructor(private prisma: PrismaService) {}

  async getAvailableTemplates(userId: string, caseTypeId?: string) {
    const whereClause: any = {
      OR: [
        { authorType: 'SYSTEM' },
        { status: 'APPROVED', isPublic: true },
        { authorId: userId }
      ]
    };

    if (caseTypeId) {
      whereClause.caseTypeId = caseTypeId;
    }

    return this.prisma.processTemplate.findMany({
      where: whereClause,
      include: {
        stages: {
          orderBy: { order: 'asc' }
        },
        caseType: true
      },
      orderBy: { createdAt: 'desc' }
    });
  }
}
